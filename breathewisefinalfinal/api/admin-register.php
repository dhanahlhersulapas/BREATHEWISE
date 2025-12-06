<?php
include 'config.php';

header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST');
header('Access-Control-Allow-Headers: Content-Type');

// Check database connection
if (!$conn) {
    echo json_encode(['success' => false, 'message' => 'Database connection failed. Please check your server configuration.']);
    exit;
}

$data = json_decode(file_get_contents('php://input'), true);

// Validate required fields
if (!isset($data['first_name'], $data['last_name'], $data['username'], $data['email'], $data['password'])) {
    echo json_encode(['success' => false, 'message' => 'All fields are required']);
    $conn->close();
    exit;
}

$first_name = $conn->real_escape_string(trim($data['first_name']));
$last_name = $conn->real_escape_string(trim($data['last_name']));
$username = $conn->real_escape_string(trim($data['username']));
$email = $conn->real_escape_string(trim($data['email']));
$password = password_hash($data['password'], PASSWORD_DEFAULT);

// Check if username or email already exists in admin table
$check_sql = "SELECT id FROM admin WHERE username = '$username' OR email = '$email' LIMIT 1";
$check_result = $conn->query($check_sql);

if ($check_result && $check_result->num_rows > 0) {
    echo json_encode(['success' => false, 'message' => 'Username or email already exists']);
    $conn->close();
    exit;
}

// Insert into admin table (same structure as users table)
$admin_sql = "INSERT INTO admin (first_name, last_name, username, email, password, role, email_verified)
              VALUES ('$first_name', '$last_name', '$username', '$email', '$password', 'admin', 1)";

if ($conn->query($admin_sql) === TRUE) {
    echo json_encode(['success' => true, 'message' => 'Admin registration successful']);
} else {
    error_log('Admin registration failed: ' . $conn->error);
    echo json_encode(['success' => false, 'message' => 'Admin registration failed. Please try again.']);
}

$conn->close();
?>
