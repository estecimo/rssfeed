<?php
require 'vendor/autoload.php';

$feedUrl = 'https://feeds.bbci.co.uk/news/world/rss.xml';
$feed = new SimplePie();
$feed->set_feed_url($feedUrl);
$feed->enable_cache(false);
$feed->init();
$feed->handle_content_type();

if ($feed->error()) {
    echo "Error: " . $feed->error() . "\n";
} else {
    echo "Items Count: " . count($feed->get_items()) . "\n";
    if (count($feed->get_items()) > 0) {
        $item = $feed->get_items()[0];
        echo "First item title: " . $item->get_title() . "\n";
    }
}
