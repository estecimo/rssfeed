<?php
if (extension_loaded('zlib')) {
    ob_start('ob_gzhandler');
}
require_once __DIR__ . '/config.php';
require_once __DIR__ . '/vendor/autoload.php';

$action = $_GET['action'] ?? '';

switch ($action) {
    case 'add_feed':
        add_feed($pdo);
        break;
    case 'get_feeds':
        get_feeds($pdo);
        break;
    case 'delete_feed':
        delete_feed($pdo);
        break;
    case 'update_news':
        update_news($pdo);
        break;
    case 'get_news':
        get_news($pdo);
        break;
    default:
        http_response_code(400);
        echo json_encode(['error' => 'Invalid action specified.']);
        break;
}

function add_feed($pdo) {
    $input = json_decode(file_get_contents('php://input'), true);
    $url = trim($input['url'] ?? '');

    if (empty($url) || !filter_var($url, FILTER_VALIDATE_URL)) {
        http_response_code(400);
        echo json_encode(['error' => 'Invalid URL provided.']);
        return;
    }

    try {
        $stmt = $pdo->prepare("INSERT INTO feeds (url) VALUES (:url)");
        $stmt->execute(['url' => $url]);
        echo json_encode(['success' => true, 'message' => 'Feed added successfully', 'id' => $pdo->lastInsertId()]);
    } catch (PDOException $e) {
        if ($e->getCode() == 23000) {
            http_response_code(409);
            echo json_encode(['error' => 'Feed URL already exists.']);
        } else {
            http_response_code(500);
            echo json_encode(['error' => 'Failed to add feed.']);
        }
    }
}

function get_feeds($pdo) {
    try {
        $stmt = $pdo->query("SELECT * FROM feeds ORDER BY added_timestamp DESC");
        $feeds = $stmt->fetchAll();
        echo json_encode(['success' => true, 'feeds' => $feeds]);
    } catch (PDOException $e) {
        http_response_code(500);
        echo json_encode(['error' => 'Failed to retrieve feeds.']);
    }
}

function delete_feed($pdo) {
    $input = json_decode(file_get_contents('php://input'), true);
    $id = intval($input['id'] ?? 0);

    if ($id <= 0) {
        http_response_code(400);
        echo json_encode(['error' => 'Invalid feed ID.']);
        return;
    }

    try {
        $stmt = $pdo->prepare("DELETE FROM feeds WHERE id = :id");
        $stmt->execute(['id' => $id]);
        echo json_encode(['success' => true, 'message' => 'Feed deleted successfully.']);
    } catch (PDOException $e) {
        http_response_code(500);
        echo json_encode(['error' => 'Failed to delete feed.']);
    }
}

function get_parallel_feeds($urls) {
    if (empty($urls)) return [];
    $mh = curl_multi_init();
    $handles = [];
    $results = [];
    foreach ($urls as $id => $url) {
        $ch = curl_init();
        curl_setopt($ch, CURLOPT_URL, $url);
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, 1);
        curl_setopt($ch, CURLOPT_FOLLOWLOCATION, 1);
        curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, false);
        curl_setopt($ch, CURLOPT_TIMEOUT, 10);
        curl_multi_add_handle($mh, $ch);
        $handles[$id] = $ch;
    }
    $active = null;
    do { $mrc = curl_multi_exec($mh, $active); } while ($mrc == CURLM_CALL_MULTI_PERFORM);
    while ($active && $mrc == CURLM_OK) {
        if (curl_multi_select($mh) != -1) {
            do { $mrc = curl_multi_exec($mh, $active); } while ($mrc == CURLM_CALL_MULTI_PERFORM);
        }
    }
    foreach ($handles as $id => $ch) {
        $results[$id] = curl_multi_getcontent($ch);
        curl_multi_remove_handle($mh, $ch);
        curl_close($ch);
    }
    curl_multi_close($mh);
    return $results;
}

function update_news($pdo) {
    try {
        $stmt = $pdo->query("SELECT id, url FROM feeds");
        $feeds = $stmt->fetchAll();
        $new_items_count = 0;
        
        $pdo->exec("DELETE FROM news WHERE pub_date < datetime('now', '-30 days')");
        
        $feedUrls = [];
        foreach ($feeds as $feedRow) {
            $feedUrls[$feedRow['id']] = $feedRow['url'];
        }
        $raw_feeds = get_parallel_feeds($feedUrls);

        foreach ($feeds as $feedRow) {
            $raw_xml = $raw_feeds[$feedRow['id']] ?? '';
            if (empty($raw_xml)) continue;

            $feed = new SimplePie();
            $feed->set_feed_url($feedRow['url']);
            $feed->set_raw_data($raw_xml);
            $feed->enable_cache(false); 
            $feed->init();
            $feed->handle_content_type();

            if ($feed->error()) {
                continue;
            }

            foreach ($feed->get_items() as $item) {
                $title = $item->get_title();
                $url = $item->get_permalink();
                $description = $item->get_description();
                $pub_date = $item->get_date('Y-m-d H:i:s');

                $categories = [];
                $item_categories = $item->get_categories();
                if ($item_categories) {
                    foreach ($item_categories as $category) {
                        $categories[] = $category->get_label();
                    }
                }
                $categories_str = implode(', ', $categories);

                try {
                    $insertStmt = $pdo->prepare("
                        INSERT INTO news (feed_id, title, url, description, pub_date, categories) 
                        VALUES (:feed_id, :title, :url, :description, :pub_date, :categories)
                    ");
                    $insertStmt->execute([
                        'feed_id' => $feedRow['id'],
                        'title' => $title,
                        'url' => $url,
                        'description' => strip_tags($description),
                        'pub_date' => $pub_date,
                        'categories' => $categories_str
                    ]);
                    $new_items_count++;
                } catch (PDOException $e) {
                    if ($e->getCode() != 23000) {
                        error_log("News Insert Error: " . $e->getMessage());
                    }
                }
            }
        }

        echo json_encode(['success' => true, 'message' => "Updated. Found $new_items_count new articles."]);

    } catch (Exception $e) {
        http_response_code(500);
        echo json_encode(['error' => 'Failed to update news: ' . $e->getMessage()]);
    }
}

function get_news($pdo) {
    $search = $_GET['search'] ?? '';
    $sortBy = $_GET['sort'] ?? 'pub_date';
    $order = $_GET['order'] ?? 'DESC';
    $page = intval($_GET['page'] ?? 1);
    if ($page < 1) $page = 1;
    $limit = intval($_GET['limit'] ?? 20);
    if ($limit < 1) $limit = 20;
    $offset = ($page - 1) * $limit;

    $allowedSortColumns = ['pub_date', 'title', 'url', 'categories'];
    if (!in_array($sortBy, $allowedSortColumns)) {
        $sortBy = 'pub_date';
    }

    $order = (strtoupper($order) === 'ASC') ? 'ASC' : 'DESC';

    try {
        $sql = "SELECT n.*, f.url as feed_source_url FROM news n 
                INNER JOIN feeds f ON n.feed_id = f.id";
        $params = [];

        if (!empty($search)) {
            $sql .= " WHERE n.title LIKE :search OR n.description LIKE :search OR n.categories LIKE :search";
            $params['search'] = '%' . $search . '%';
        }

        $sql .= " ORDER BY " . $sortBy . " " . $order;
        $sql .= " LIMIT " . intval($limit) . " OFFSET " . intval($offset);

        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $news = $stmt->fetchAll();

        // Truncate payload string sizes
        foreach ($news as &$item) {
            if (!empty($item['description']) && mb_strlen($item['description']) > 250) {
                $item['description'] = mb_strimwidth($item['description'], 0, 250, '...');
            }
        }

        echo json_encode(['success' => true, 'news' => $news]);

    } catch (PDOException $e) {
        http_response_code(500);
        echo json_encode(['error' => 'Failed to retrieve news.', 'details' => $e->getMessage()]);
    }
}
?>
