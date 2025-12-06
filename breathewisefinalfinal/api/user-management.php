<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE');
header('Access-Control-Allow-Headers: Content-Type');

require_once 'config.php';

$method = $_SERVER['REQUEST_METHOD'];

switch ($method) {
    case 'GET':
        getUsers();
        break;
    case 'POST':
        updateUser();
        break;
    case 'DELETE':
        deleteUser();
        break;
    default:
        http_response_code(405);
        echo json_encode(['success' => false, 'message' => 'Method not allowed']);
        break;
}

function getUsers() {
    global $conn;

    // Check if connection is available
    if (!$conn) {
        http_response_code(500);
        echo json_encode(['success' => false, 'message' => 'Database connection failed']);
        return;
    }

    $sql = "(SELECT id, first_name, last_name, username, email, role, email_verified, avatar, created_at, updated_at, 'user' as table_type
             FROM users)
             UNION ALL
             (SELECT id, first_name, last_name, username, email, role, email_verified, avatar, created_at, updated_at, 'admin' as table_type
             FROM admin)
             ORDER BY created_at DESC";

    $result = $conn->query($sql);

    if ($result) {
        $users = [];
        while ($row = $result->fetch_assoc()) {
            $users[] = [
                'id' => $row['id'],
                'first_name' => $row['first_name'],
                'last_name' => $row['last_name'],
                'username' => $row['username'],
                'email' => $row['email'],
                'role' => $row['role'],
                'email_verified' => $row['email_verified'],
                'avatar' => $row['avatar'],
                'created_at' => $row['created_at'],
                'updated_at' => $row['updated_at'],
                'table_type' => $row['table_type']
            ];
        }
        echo json_encode(['success' => true, 'users' => $users]);
    } else {
        http_response_code(500);
        echo json_encode(['success' => false, 'message' => 'Database error: ' . $conn->error]);
    }

    // Close the connection
    $conn->close();
}

function updateUser() {
    global $conn;

    // Check if connection is available
    if (!$conn) {
        http_response_code(500);
        echo json_encode(['success' => false, 'message' => 'Database connection failed']);
        return;
    }

    // Check if this is a multipart form data (file upload)
    if (isset($_FILES['avatar'])) {
        handleAvatarUpload();
        return;
    }

    $data = json_decode(file_get_contents('php://input'), true);

    if (!isset($data['id']) || !isset($data['table_type'])) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'User ID and table type required']);
        return;
    }

    $id = (int)$data['id'];
    $table_type = $conn->real_escape_string($data['table_type']);
    $table = ($table_type === 'admin') ? 'admin' : 'users';
    $updates = [];

    $allowed_fields = ['first_name', 'last_name', 'username', 'email', 'role', 'email_verified', 'avatar', 'password'];

    foreach ($allowed_fields as $field) {
        if (isset($data[$field])) {
            $value = $data[$field];
            if ($field === 'password') {
                $value = password_hash($value, PASSWORD_DEFAULT);
            }
            $updates[] = "$field = '" . $conn->real_escape_string($value) . "'";
        }
    }

    if (empty($updates)) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'No valid fields to update']);
        return;
    }

    $sql = "UPDATE $table SET " . implode(', ', $updates) . " WHERE id = $id";

    if ($conn->query($sql) === TRUE) {
        echo json_encode(['success' => true, 'message' => 'User updated successfully']);
    } else {
        http_response_code(500);
        echo json_encode(['success' => false, 'message' => 'Failed to update user']);
    }
}

function handleAvatarUpload() {
    global $conn;

    // Check if connection is available
    if (!$conn) {
        http_response_code(500);
        echo json_encode(['success' => false, 'message' => 'Database connection failed']);
        return;
    }

    if (!isset($_POST['id']) || !isset($_POST['table_type'])) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'User ID and table type required']);
        return;
    }

    $id = (int)$_POST['id'];
    $table_type = $conn->real_escape_string($_POST['table_type']);
    $table = ($table_type === 'admin') ? 'admin' : 'users';

    // Validate file upload
    if (!isset($_FILES['avatar']) || $_FILES['avatar']['error'] !== UPLOAD_ERR_OK) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'No file uploaded or upload error']);
        return;
    }

    $file = $_FILES['avatar'];

    // Validate file type
    $allowed_types = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    if (!in_array($file['type'], $allowed_types)) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Invalid file type. Only JPEG, PNG, GIF, and WebP are allowed']);
        return;
    }

    // Validate file size (max 2MB)
    if ($file['size'] > 2 * 1024 * 1024) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'File too large. Maximum size is 2MB']);
        return;
    }

    // Read file content and convert to base64
    $imageData = file_get_contents($file['tmp_name']);
    if ($imageData === false) {
        http_response_code(500);
        echo json_encode(['success' => false, 'message' => 'Failed to read uploaded file']);
        return;
    }

    $base64Image = 'data:' . $file['type'] . ';base64,' . base64_encode($imageData);

    // Update database
    $sql = "UPDATE $table SET avatar = '" . $conn->real_escape_string($base64Image) . "' WHERE id = $id";

    if ($conn->query($sql) === TRUE) {
        echo json_encode(['success' => true, 'message' => 'Avatar updated successfully']);
    } else {
        http_response_code(500);
        echo json_encode(['success' => false, 'message' => 'Failed to update avatar: ' . $conn->error]);
    }
}

function deleteUser() {
    global $conn;

    // Check if connection is available
    if (!$conn) {
        http_response_code(500);
        echo json_encode(['success' => false, 'message' => 'Database connection failed']);
        return;
    }

    $data = json_decode(file_get_contents('php://input'), true);

    if (!isset($data['id']) || !isset($data['table_type'])) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'User ID and table type required']);
        return;
    }

    $id = (int)$data['id'];
    $table_type = $conn->real_escape_string($data['table_type']);
    $table = ($table_type === 'admin') ? 'admin' : 'users';

    // Delete from the appropriate table
    $sql = "DELETE FROM $table WHERE id = $id";
    if ($conn->query($sql) === TRUE) {
        echo json_encode(['success' => true, 'message' => 'User deleted successfully']);
    } else {
        http_response_code(500);
        echo json_encode(['success' => false, 'message' => 'Failed to delete user']);
    }
}
?>
