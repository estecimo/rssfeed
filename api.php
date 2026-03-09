<?php
// api.php
require_once __DIR__ . '/config.php';
require_once __DIR__ . '/vendor/autoload.php';

// Action router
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

// -----------------------------------------------------------------------------
// Functions
// -----------------------------------------------------------------------------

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
        if ($e->getCode() == 23000) { // Integrity constraint violation (UNIQUE)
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

function update_news($pdo) {
    try {
        $stmt = $pdo->query("SELECT id, url FROM feeds");
        $feeds = $stmt->fetchAll();

        $new_items_count = 0;

        foreach ($feeds as $feedRow) {
            $feed = new SimplePie();
            $feed->set_feed_url($feedRow['url']);
            $feed->enable_cache(false); 
            $feed->set_curl_options([CURLOPT_SSL_VERIFYPEER => false]);
            $feed->init();
            $feed->handle_content_type();

            if ($feed->error()) {
                // Skip errors or log them (ignored for now)
                continue;
            }

            foreach ($feed->get_items() as $item) {
                $title = $item->get_title();
                $url = $item->get_permalink();
                $description = $item->get_description();
                $pub_date = $item->get_date('Y-m-d H:i:s');
                
                // Get categories
                $categories = [];
                $item_categories = $item->get_categories();
                if ($item_categories) {
                    foreach ($item_categories as $category) {
                        $categories[] = $category->get_label();
                    }
                }
                $categories_str = implode(', ', $categories);

                // Insert, ignoring duplicates based on URL (schema is UNIQUE)
                try {
                    $insertStmt = $pdo->prepare("
                        INSERT INTO news (feed_id, title, url, description, pub_date, categories) 
                        VALUES (:feed_id, :title, :url, :description, :pub_date, :categories)
                    ");
                    $insertStmt->execute([
                        'feed_id' => $feedRow['id'],
                        'title' => $title,
                        'url' => $url,
                        'description' => strip_tags($description), // simple cleanup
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

    // Whitelist columns for sorting to prevent SQL injection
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
            // Search in title, description, and categories
            $sql .= " WHERE n.title LIKE :search OR n.description LIKE :search OR n.categories LIKE :search";
            $params['search'] = '%' . $search . '%';
        }

        $sql .= " ORDER BY " . $sortBy . " " . $order;
        // Optional pagination can be added here LIMIT X OFFSET Y

        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $news = $stmt->fetchAll();

        echo json_encode(['success' => true, 'news' => $news]);

    } catch (PDOException $e) {
        http_response_code(500);
        echo json_encode(['error' => 'Failed to retrieve news.', 'details' => $e->getMessage()]);
    }
}
?>
