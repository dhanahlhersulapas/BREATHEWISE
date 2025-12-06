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

// Create users table if it doesn't exist
$createTableSQL = "CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    first_name VARCHAR(50) NOT NULL,
    last_name VARCHAR(50) NOT NULL,
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    role ENUM('user', 'admin') DEFAULT 'user',
    email_verified BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_username (username),
    INDEX idx_email (email),
    INDEX idx_role (role)
)";

if ($conn->query($createTableSQL) !== TRUE) {
    error_log('Database setup failed: ' . $conn->error);
    echo json_encode(['success' => false, 'message' => 'Database setup failed. Please check your database configuration.']);
    $conn->close();
    exit;
}

$data = json_decode(file_get_contents('php://input'), true);

// Validate input data
if (!$data || !isset($data['first_name'], $data['last_name'], $data['username'], $data['email'], $data['password'], $data['role'])) {
    echo json_encode(['success' => false, 'message' => 'Missing required fields']);
    $conn->close();
    exit;
}

$first_name = $conn->real_escape_string(trim($data['first_name']));
$last_name = $conn->real_escape_string(trim($data['last_name']));
$username = $conn->real_escape_string(trim($data['username']));
$email = $conn->real_escape_string(trim($data['email']));
$password = password_hash($data['password'], PASSWORD_DEFAULT);
$role = $conn->real_escape_string($data['role']);

// Validate role
if (!in_array($role, ['user', 'admin'])) {
    echo json_encode(['success' => false, 'message' => 'Invalid role specified']);
    $conn->close();
    exit;
}

// Check if username or email already exists
$checkSQL = "SELECT id FROM users WHERE username = '$username' OR email = '$email' LIMIT 1";
$result = $conn->query($checkSQL);

if ($result && $result->num_rows > 0) {
    echo json_encode(['success' => false, 'message' => 'Username or email already exists']);
    $conn->close();
    exit;
}

$sql = "INSERT INTO users (first_name, last_name, username, email, password, role)
        VALUES ('$first_name', '$last_name', '$username', '$email', '$password', '$role')";

if ($conn->query($sql) === TRUE) {
    echo json_encode(['success' => true, 'message' => 'Account created successfully!']);
} else {
    error_log('Registration failed: ' . $conn->error);
    echo json_encode(['success' => false, 'message' => 'Registration failed. Please try again.']);
}

$conn->close();
?>
