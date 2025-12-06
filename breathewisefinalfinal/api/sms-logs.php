<?php
/**
 * BreatheWise SMS Logs API
 * Handles SMS log management and retrieval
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

class SMSLogsAPI {
    private $conn;

    public function __construct($conn) {
        $this->conn = $conn;
    }

    /**
     * Get SMS logs with pagination
     */
    public function getSMSLogs($limit = 50, $offset = 0) {
        try {
            // Get total count
            $countSql = "SELECT COUNT(*) as total FROM sms_logs";
            $countResult = $this->conn->query($countSql);
            $totalCount = $countResult->fetch_assoc()['total'];

            // Get logs with pagination
            $sql = "SELECT id, time_sent, type, message, recipient, status
                    FROM sms_logs
                    ORDER BY time_sent DESC
                    LIMIT ? OFFSET ?";

            $stmt = $this->conn->prepare($sql);
            $stmt->bind_param('ii', $limit, $offset);
            $stmt->execute();

            $result = $stmt->get_result();
            $logs = [];

            while ($row = $result->fetch_assoc()) {
                $logs[] = [
                    'id' => $row['id'],
                    'time_sent' => $row['time_sent'],
                    'type' => $row['type'],
                    'message' => $row['message'],
                    'recipient' => $row['recipient'],
                    'status' => $row['status'],
                    'formatted_time' => date('M j, Y g:i A', strtotime($row['time_sent']))
                ];
            }

            return [
                'success' => true,
                'logs' => $logs,
                'pagination' => [
                    'total' => $totalCount,
                    'limit' => $limit,
                    'offset' => $offset,
                    'has_more' => ($offset + $limit) < $totalCount
                ]
            ];

        } catch (Exception $e) {
            return [
                'success' => false,
                'message' => 'Failed to retrieve SMS logs: ' . $e->getMessage()
            ];
        }
    }

    /**
     * Add a new SMS log
     */
    public function addSMSLog($type, $message, $recipient, $status = 'Pending') {
        try {
            $sql = "INSERT INTO sms_logs (type, message, recipient, status)
                    VALUES (?, ?, ?, ?)";

            $stmt = $this->conn->prepare($sql);
            $stmt->bind_param('ssss', $type, $message, $recipient, $status);

            if ($stmt->execute()) {
                return [
                    'success' => true,
                    'message' => 'SMS log added successfully',
                    'id' => $this->conn->insert_id
                ];
            } else {
                return [
                    'success' => false,
                    'message' => 'Failed to add SMS log'
                ];
            }

        } catch (Exception $e) {
            return [
                'success' => false,
                'message' => 'Failed to add SMS log: ' . $e->getMessage()
            ];
        }
    }

    /**
     * Delete an SMS log
     */
    public function deleteSMSLog($id) {
        try {
            $sql = "DELETE FROM sms_logs WHERE id = ?";

            $stmt = $this->conn->prepare($sql);
            $stmt->bind_param('i', $id);

            if ($stmt->execute()) {
                return [
                    'success' => true,
                    'message' => 'SMS log deleted successfully'
                ];
            } else {
                return [
                    'success' => false,
                    'message' => 'Failed to delete SMS log'
                ];
            }

        } catch (Exception $e) {
            return [
                'success' => false,
                'message' => 'Failed to delete SMS log: ' . $e->getMessage()
            ];
        }
    }

    /**
     * Clear all SMS logs
     */
    public function clearAllSMSLogs() {
        try {
            $sql = "DELETE FROM sms_logs";

            if ($this->conn->query($sql)) {
                return [
                    'success' => true,
                    'message' => 'All SMS logs cleared successfully'
                ];
            } else {
                return [
                    'success' => false,
                    'message' => 'Failed to clear SMS logs'
                ];
            }

        } catch (Exception $e) {
            return [
                'success' => false,
                'message' => 'Failed to clear SMS logs: ' . $e->getMessage()
            ];
        }
    }

    /**
     * Search SMS logs
     */
    public function searchSMSLogs($query, $limit = 50) {
        try {
            $searchTerm = '%' . $query . '%';
            $sql = "SELECT id, time_sent, type, message, recipient, status
                    FROM sms_logs
                    WHERE message LIKE ? OR recipient LIKE ?
                    ORDER BY time_sent DESC
                    LIMIT ?";

            $stmt = $this->conn->prepare($sql);
            $stmt->bind_param('ssi', $searchTerm, $searchTerm, $limit);
            $stmt->execute();

            $result = $stmt->get_result();
            $logs = [];

            while ($row = $result->fetch_assoc()) {
                $logs[] = [
                    'id' => $row['id'],
                    'time_sent' => $row['time_sent'],
                    'type' => $row['type'],
                    'message' => $row['message'],
                    'recipient' => $row['recipient'],
                    'status' => $row['status'],
                    'formatted_time' => date('M j, Y g:i A', strtotime($row['time_sent']))
                ];
            }

            return [
                'success' => true,
                'logs' => $logs,
                'query' => $query
            ];

        } catch (Exception $e) {
            return [
                'success' => false,
                'message' => 'Failed to search SMS logs: ' . $e->getMessage()
            ];
        }
    }
}

// Handle API requests
$api = new SMSLogsAPI($conn);

$method = $_SERVER['REQUEST_METHOD'];
$path = $_GET['path'] ?? '';

switch ($method) {
    case 'GET':
        if ($path === 'all' || empty($path)) {
            $limit = $_GET['limit'] ?? 50;
            $offset = $_GET['offset'] ?? 0;
            $response = $api->getSMSLogs($limit, $offset);
            http_response_code($response['success'] ? 200 : 500);
            echo json_encode($response);
        } elseif ($path === 'search' && isset($_GET['q'])) {
            $query = $_GET['q'];
            $limit = $_GET['limit'] ?? 50;
            $response = $api->searchSMSLogs($query, $limit);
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

        if (isset($input['type']) && isset($input['message']) && isset($input['recipient'])) {
            $status = $input['status'] ?? 'Pending';
            $response = $api->addSMSLog($input['type'], $input['message'], $input['recipient'], $status);
            http_response_code($response['success'] ? 201 : 500);
            echo json_encode($response);
        } elseif (isset($input['action']) && $input['action'] === 'clear_all') {
            $response = $api->clearAllSMSLogs();
            http_response_code($response['success'] ? 200 : 500);
            echo json_encode($response);
        } else {
            http_response_code(400);
            echo json_encode([
                'success' => false,
                'message' => 'Missing required fields: type, message, and recipient'
            ]);
        }
        break;

    case 'DELETE':
        $input = json_decode(file_get_contents('php://input'), true);

        if (isset($input['id'])) {
            $response = $api->deleteSMSLog($input['id']);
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
