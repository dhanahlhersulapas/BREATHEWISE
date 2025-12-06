<?php
/**
 * BreatheWise Notifications API
 * Handles notification management and retrieval
 */

header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

require_once 'config.php';

// Handle preflight requests
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

class NotificationsAPI {
    private $conn;

    public function __construct($conn) {
        $this->conn = $conn;
    }

    /**
     * Get all notifications
     */
    public function getNotifications($limit = 50) {
        try {
            $sql = "SELECT id, message, type, created_at
                    FROM notifications
                    ORDER BY created_at DESC
                    LIMIT ?";

            $stmt = $this->conn->prepare($sql);
            $stmt->bind_param('i', $limit);
            $stmt->execute();

            $result = $stmt->get_result();
            $notifications = [];

            while ($row = $result->fetch_assoc()) {
                $notifications[] = [
                    'id' => $row['id'],
                    'message' => $row['message'],
                    'type' => $row['type'],
                    'timestamp' => $row['created_at'],
                    'formatted_time' => $this->formatTimeAgo($row['created_at'])
                ];
            }

            return [
                'success' => true,
                'notifications' => $notifications
            ];

        } catch (Exception $e) {
            return [
                'success' => false,
                'message' => 'Failed to retrieve notifications: ' . $e->getMessage()
            ];
        }
    }

    /**
     * Add a new notification
     */
    public function addNotification($message, $type = 'info') {
        try {
            $sql = "INSERT INTO notifications (message, type, created_at)
                    VALUES (?, ?, NOW())";

            $stmt = $this->conn->prepare($sql);
            $stmt->bind_param('ss', $message, $type);

            if ($stmt->execute()) {
                return [
                    'success' => true,
                    'message' => 'Notification added successfully',
                    'id' => $this->conn->insert_id
                ];
            } else {
                return [
                    'success' => false,
                    'message' => 'Failed to add notification'
                ];
            }

        } catch (Exception $e) {
            return [
                'success' => false,
                'message' => 'Failed to add notification: ' . $e->getMessage()
            ];
        }
    }

    /**
     * Delete a notification
     */
    public function deleteNotification($id) {
        try {
            $sql = "DELETE FROM notifications WHERE id = ?";

            $stmt = $this->conn->prepare($sql);
            $stmt->bind_param('i', $id);

            if ($stmt->execute()) {
                return [
                    'success' => true,
                    'message' => 'Notification deleted successfully'
                ];
            } else {
                return [
                    'success' => false,
                    'message' => 'Failed to delete notification'
                ];
            }

        } catch (Exception $e) {
            return [
                'success' => false,
                'message' => 'Failed to delete notification: ' . $e->getMessage()
            ];
        }
    }

    /**
     * Clear all notifications
     */
    public function clearAllNotifications() {
        try {
            $sql = "DELETE FROM notifications";

            if ($this->conn->query($sql)) {
                return [
                    'success' => true,
                    'message' => 'All notifications cleared successfully'
                ];
            } else {
                return [
                    'success' => false,
                    'message' => 'Failed to clear notifications'
                ];
            }

        } catch (Exception $e) {
            return [
                'success' => false,
                'message' => 'Failed to clear notifications: ' . $e->getMessage()
            ];
        }
    }

    /**
     * Format timestamp to "time ago" format
     */
    private function formatTimeAgo($timestamp) {
        $now = new DateTime();
        $notificationTime = new DateTime($timestamp);
        $interval = $now->diff($notificationTime);

        if ($interval->y > 0) {
            return $interval->y . ' year' . ($interval->y > 1 ? 's' : '') . ' ago';
        } elseif ($interval->m > 0) {
            return $interval->m . ' month' . ($interval->m > 1 ? 's' : '') . ' ago';
        } elseif ($interval->d > 0) {
            return $interval->d . ' day' . ($interval->d > 1 ? 's' : '') . ' ago';
        } elseif ($interval->h > 0) {
            return $interval->h . ' hour' . ($interval->h > 1 ? 's' : '') . ' ago';
        } elseif ($interval->i > 0) {
            return $interval->i . ' minute' . ($interval->i > 1 ? 's' : '') . ' ago';
        } else {
            return 'Just now';
        }
    }
}

// Handle API requests
$api = new NotificationsAPI($conn);

$method = $_SERVER['REQUEST_METHOD'];
$path = $_GET['path'] ?? '';

switch ($method) {
    case 'GET':
        if ($path === 'all' || empty($path)) {
            $limit = $_GET['limit'] ?? 50;
            $response = $api->getNotifications($limit);
            http_response_code($response['success'] ? 200 : 500);
            echo json_encode($response);
        } else {
            http_response_code(404);
            echo json_encode([
                'success' => false,
                'message' => 'Endpoint not found'
            ]);
        }
        break;

    case 'POST':
        $input = json_decode(file_get_contents('php://input'), true);

        if (isset($input['message'])) {
            $type = $input['type'] ?? 'info';
            $response = $api->addNotification($input['message'], $type);
            http_response_code($response['success'] ? 201 : 500);
            echo json_encode($response);
        } elseif (isset($input['action']) && $input['action'] === 'clear_all') {
            $response = $api->clearAllNotifications();
            http_response_code($response['success'] ? 200 : 500);
            echo json_encode($response);
        } else {
            http_response_code(400);
            echo json_encode([
                'success' => false,
                'message' => 'Missing required field: message'
            ]);
        }
        break;

    case 'DELETE':
        $input = json_decode(file_get_contents('php://input'), true);

        if (isset($input['id'])) {
            $response = $api->deleteNotification($input['id']);
            http_response_code($response['success'] ? 200 : 500);
            echo json_encode($response);
        } else {
            http_response_code(400);
            echo json_encode([
                'success' => false,
                'message' => 'Missing required field: id'
            ]);
        }
        break;

    default:
        http_response_code(405);
        echo json_encode([
            'success' => false,
            'message' => 'Method not allowed'
        ]);
        break;
}

$conn->close();
?>
