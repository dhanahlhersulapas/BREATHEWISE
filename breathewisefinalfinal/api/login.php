<?php
include 'config.php';

header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

// Handle preflight OPTIONS request
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit(0);
}

// Check database connection
if (!$conn) {
    echo json_encode(['success' => false, 'message' => 'Database connection failed. Please check your server configuration.']);
    exit;
}

// Check if tables exist, if not return error
$result = $conn->query("SHOW TABLES LIKE 'users'");
if (!$result || $result->num_rows == 0) {
    echo json_encode(['success' => false, 'message' => 'Database tables not found. Please run database setup.']);
    $conn->close();
    exit;
}

$data = json_decode(file_get_contents('php://input'), true);

// Validate input data
if (!$data || !isset($data['username'], $data['password'])) {
    echo json_encode(['success' => false, 'message' => 'Missing required fields']);
    $conn->close();
    exit;
}

$username = $conn->real_escape_string(trim($data['username']));
$password = $data['password'];

// Check if user exists (by username or email)
$sql = "SELECT id, first_name, last_name, username, email, password, role, email_verified, avatar FROM users WHERE username = '$username' OR email = '$username' LIMIT 1";
$result = $conn->query($sql);

if ($result && $result->num_rows > 0) {
    $user = $result->fetch_assoc();

    // Verify password
    if (password_verify($password, $user['password'])) {
        // Check if email is verified (optional, depending on your requirements)
        // if ($user['email_verified'] != 1) {
        //     echo json_encode(['success' => false, 'message' => 'Please verify your email before logging in.']);
        //     $conn->close();
        //     exit;
        // }

        // Update last_login
        $update_sql = "UPDATE users SET last_login = NOW() WHERE id = " . $user['id'];
        $conn->query($update_sql);

        // Login successful
        $userData = [
            'id' => $user['id'],
            'first_name' => $user['first_name'],
            'last_name' => $user['last_name'],
            'username' => $user['username'],
            'email' => $user['email'],
            'role' => $user['role'],
            'avatar' => $user['avatar'],
            'table_type' => 'users',
            'isAuthenticated' => true
        ];

        echo json_encode([
            'success' => true,
            'message' => 'Login successful!',
            'user' => $userData
        ]);
    } else {
        echo json_encode(['success' => false, 'message' => 'Invalid username or password']);
    }
} else {
    echo json_encode(['success' => false, 'message' => 'Invalid username or password']);
}

$conn->close();
?>
