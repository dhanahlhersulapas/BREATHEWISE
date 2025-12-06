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
$result = $conn->query("SHOW TABLES LIKE 'admin'");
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

// Check if admin exists in admin table
$sql = "SELECT id, first_name, last_name, username, email, password, role, email_verified, avatar FROM admin WHERE username = '$username' LIMIT 1";
$result = $conn->query($sql);

if ($result && $result->num_rows > 0) {
    $admin = $result->fetch_assoc();

    // Verify password
    if (password_verify($password, $admin['password'])) {
        // Check if email is verified (optional, depending on your requirements)
        // if ($admin['email_verified'] != 1) {
        //     echo json_encode(['success' => false, 'message' => 'Please verify your email before logging in.']);
        //     $conn->close();
        //     exit;
        // }

        // Update last_login in admin table
        $update_sql = "UPDATE admin SET last_login = NOW() WHERE id = " . $admin['id'];
        $conn->query($update_sql);

        // Login successful
        $adminData = [
            'id' => $admin['id'],
            'first_name' => $admin['first_name'],
            'last_name' => $admin['last_name'],
            'username' => $admin['username'],
            'email' => $admin['email'],
            'role' => $admin['role'],
            'avatar' => $admin['avatar'],
            'table_type' => 'admin',
            'isAuthenticated' => true
        ];

        echo json_encode([
            'success' => true,
            'message' => 'Admin login successful!',
            'user' => $adminData
        ]);
    } else {
        echo json_encode(['success' => false, 'message' => 'Invalid username or password']);
    }
} else {
    echo json_encode(['success' => false, 'message' => 'Invalid username or password']);
}

$conn->close();
?>
