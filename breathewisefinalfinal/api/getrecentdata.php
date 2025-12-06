<?php
/**
 * Get Recent Sensor Data API
 * Retrieves the most recent sensor data from the sensor_data table
 */

header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

// Handle preflight requests
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// Include database configuration
require_once 'config.php';

try {
    // Query for the most recent sensor data
    $sql = "SELECT voc, co2, pm25, pm10, timestamp
            FROM sensor_data
            ORDER BY timestamp DESC
            LIMIT 1";

    $result = $conn->query($sql);

    if ($result && $result->num_rows > 0) {
        $row = $result->fetch_assoc();

        // Format the data as expected by the dashboard
        $data = [
            'sensors' => [
                'voc' => [
                    'value' => floatval($row['voc']),
                    'unit' => 'ppb',
                    'timestamp' => strtotime($row['timestamp']) * 1000
                ],
                'co2' => [
                    'value' => floatval($row['co2']),
                    'unit' => 'ppm',
                    'timestamp' => strtotime($row['timestamp']) * 1000
                ],
                'pm25' => [
                    'value' => floatval($row['pm25']),
                    'unit' => 'µg/m³',
                    'timestamp' => strtotime($row['timestamp']) * 1000
                ],
                'pm10' => [
                    'value' => floatval($row['pm10']),
                    'unit' => 'µg/m³',
                    'timestamp' => strtotime($row['timestamp']) * 1000
                ],

            ]
        ];

        // Get fan status
        $fanSql = "SELECT status FROM fan_status ORDER BY timestamp DESC LIMIT 1";
        $fanResult = $conn->query($fanSql);
        if ($fanResult && $fanResult->num_rows > 0) {
            $fanRow = $fanResult->fetch_assoc();
            $data['fan_status'] = $fanRow['status'] === 'on';
        } else {
            $data['fan_status'] = false; // Default to off if no data
        }



        echo json_encode([
            'success' => true,
            'data' => $data,
            'source' => 'database'
        ]);
    } else {
        // No data found in database
        echo json_encode([
            'success' => false,
            'message' => 'No sensor data available in database',
            'error' => 'No data found'
        ]);
    }

} catch (Exception $e) {
    echo json_encode([
        'success' => false,
        'message' => 'Failed to retrieve sensor data: ' . $e->getMessage(),
        'error' => $e->getMessage()
    ]);
}

$conn->close();
?>
