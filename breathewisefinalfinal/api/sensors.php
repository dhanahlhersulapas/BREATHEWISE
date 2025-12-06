<?php
/**
 * BreatheWise Sensor Data API
 * Provides real-time sensor readings from connected devices
 */

header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

// Handle preflight requests
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// Include database configuration
require_once 'config.php';

class SensorAPI {
    private $conn;
    private $sensorTypes = [
        'pm25', 'pm10', 'co2', 'voc', 'fan'
    ];

    public function __construct($conn) {
        $this->conn = $conn;
    }

    /**
     * Get current sensor readings
     */
    public function getCurrentReadings() {
        try {
            // Try to get real sensor data first
            $realData = $this->getRealSensorData();

            if ($realData) {
                return [
                    'success' => true,
                    'data' => $realData,
                    'source' => 'real'
                ];
            }

            // Fallback to database data
            $dbData = $this->getDatabaseSensorData();

            if ($dbData) {
                return [
                    'success' => true,
                    'data' => $dbData,
                    'source' => 'database'
                ];
            }

            // No data available
            return [
                'success' => false,
                'message' => 'No sensor data available from real sensors or database',
                'error' => 'No data found'
            ];

        } catch (Exception $e) {
            return [
                'success' => false,
                'message' => 'Failed to retrieve sensor data: ' . $e->getMessage(),
                'error' => $e->getMessage()
            ];
        }
    }

    /**
     * Get real sensor data from connected devices
     */
    private function getRealSensorData() {
        // This is where you would integrate with actual sensors
        // Examples of real sensor integrations:

        // 1. Serial connection to Arduino/Raspberry Pi
        // 2. HTTP API calls to sensor devices
        // 3. MQTT broker subscriptions
        // 4. IoT platform APIs (AWS IoT, Azure IoT Hub, etc.)

        // For now, return null to trigger fallback
        return null;

        // Example implementation for HTTP-based sensors:
        /*
        $sensorEndpoints = [
            'pm25' => 'http://sensor-device-1.local/pm25',
            'pm10' => 'http://sensor-device-1.local/pm10',
            'co2' => 'http://sensor-device-2.local/co2',
            'voc' => 'http://sensor-device-2.local/voc'
        ];

        $realData = ['sensors' => []];

        foreach ($sensorEndpoints as $type => $url) {
            try {
                $context = stream_context_create([
                    'http' => [
                        'method' => 'GET',
                        'timeout' => 2,
                        'header' => 'Content-Type: application/json'
                    ]
                ]);

                $response = file_get_contents($url, false, $context);

                if ($response !== false) {
                    $data = json_decode($response, true);
                    if (isset($data['value'])) {
                        $realData['sensors'][$type] = [
                            'value' => floatval($data['value']),
                            'unit' => $data['unit'] ?? $this->getDefaultUnit($type),
                            'timestamp' => $data['timestamp'] ?? time() * 1000
                        ];
                    }
                }
            } catch (Exception $e) {
                // Log error but continue with other sensors
                error_log("Sensor {$type} error: " . $e->getMessage());
            }
        }

        return !empty($realData['sensors']) ? $realData : null;
        */
    }

    /**
     * Get sensor data from database
     */
    private function getDatabaseSensorData() {
        try {
            $sql = "SELECT voc, co2, pm25, pm10, timestamp
                    FROM sensor_data
                    ORDER BY timestamp DESC
                    LIMIT 1";

            $result = $this->conn->query($sql);

            if ($result && $result->num_rows > 0) {
                $row = $result->fetch_assoc();
                $data = ['sensors' => []];

                // Map the data to the expected format
                $data['sensors']['voc'] = [
                    'value' => floatval($row['voc']),
                    'unit' => 'ppb',
                    'timestamp' => strtotime($row['timestamp']) * 1000
                ];
                $data['sensors']['co2'] = [
                    'value' => floatval($row['co2']),
                    'unit' => 'ppm',
                    'timestamp' => strtotime($row['timestamp']) * 1000
                ];
                $data['sensors']['pm25'] = [
                    'value' => floatval($row['pm25']),
                    'unit' => 'µg/m³',
                    'timestamp' => strtotime($row['timestamp']) * 1000
                ];
                $data['sensors']['pm10'] = [
                    'value' => floatval($row['pm10']),
                    'unit' => 'µg/m³',
                    'timestamp' => strtotime($row['timestamp']) * 1000
                ];

                // Get fan status
                $fanSql = "SELECT status, timestamp FROM fan_status ORDER BY timestamp DESC LIMIT 1";
                $fanResult = $this->conn->query($fanSql);
                if ($fanResult && $fanResult->num_rows > 0) {
                    $fanRow = $fanResult->fetch_assoc();
                    $data['sensors']['fan'] = [
                        'value' => $fanRow['status'] === 'on' ? 1 : 0,
                        'unit' => '',
                        'timestamp' => strtotime($fanRow['timestamp']) * 1000
                    ];
                }



                return $data;
            }

            return null;

        } catch (Exception $e) {
            error_log("Database sensor data error: " . $e->getMessage());
            return null;
        }
    }



    /**
     * Get default unit for sensor type
     */
    private function getDefaultUnit($sensorType) {
        $units = [
            'pm25' => 'µg/m³',
            'pm10' => 'µg/m³',
            'co2' => 'ppm',
            'voc' => 'ppb'
        ];

        return $units[$sensorType] ?? 'units';
    }

    /**
     * Store sensor reading in database
     */
    public function storeReading($sensorType, $value, $unit = null) {
        try {
            // For sensor_data table, we need all sensor values at once
            // This method is kept for backward compatibility but should be updated
            // to store complete sensor readings
            $unit = $unit ?? $this->getDefaultUnit($sensorType);
            $timestamp = date('Y-m-d H:i:s');

            // For now, we'll store individual readings in sensor_readings table
            // if it exists, otherwise this will fail gracefully
            $sql = "INSERT INTO sensor_readings (sensor_type, value, unit, timestamp)
                    VALUES (?, ?, ?, ?)";

            $stmt = $this->conn->prepare($sql);
            $stmt->bind_param('sdss', $sensorType, $value, $unit, $timestamp);

            return $stmt->execute();

        } catch (Exception $e) {
            error_log("Store sensor reading error: " . $e->getMessage());
            return false;
        }
    }

    /**
     * Store complete sensor data reading
     */
    public function storeCompleteReading($voc, $co2, $pm25, $pm10) {
        try {
            $timestamp = date('Y-m-d H:i:s');

            $sql = "INSERT INTO sensor_data (voc, co2, pm25, pm10, timestamp)
                    VALUES (?, ?, ?, ?, ?)";

            $stmt = $this->conn->prepare($sql);
            $stmt->bind_param('dddds', $voc, $co2, $pm25, $pm10, $timestamp);

            return $stmt->execute();

        } catch (Exception $e) {
            error_log("Store complete sensor reading error: " . $e->getMessage());
            return false;
        }
    }

    /**
     * Get sensor history for charts
     */
    public function getSensorHistory($sensorType, $hours = 24) {
        try {
            $sql = "SELECT value, timestamp
                    FROM sensor_readings
                    WHERE sensor_type = ?
                    AND timestamp >= DATE_SUB(NOW(), INTERVAL ? HOUR)
                    ORDER BY timestamp ASC";

            $stmt = $this->conn->prepare($sql);
            $stmt->bind_param('si', $sensorType, $hours);
            $stmt->execute();

            $result = $stmt->get_result();
            $data = ['labels' => [], 'values' => []];

            while ($row = $result->fetch_assoc()) {
                $data['labels'][] = date('H:i', strtotime($row['timestamp']));
                $data['values'][] = floatval($row['value']);
            }

            return $data;

        } catch (Exception $e) {
            error_log("Get sensor history error: " . $e->getMessage());
            return ['labels' => [], 'values' => []];
        }
    }
}

// Handle API requests
$api = new SensorAPI($conn);

$method = $_SERVER['REQUEST_METHOD'];
$path = $_GET['path'] ?? '';

switch ($method) {
    case 'GET':
        if ($path === 'readings' || empty($path)) {
            $response = $api->getCurrentReadings();
            http_response_code($response['success'] ? 200 : 500);
            echo json_encode($response);
        } elseif (preg_match('/^history\/([^\/]+)$/', $path, $matches)) {
            $sensorType = $matches[1];
            $hours = $_GET['hours'] ?? 24;
            $response = $api->getSensorHistory($sensorType, $hours);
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

        // Check if it's a complete sensor data reading
        if (isset($input['voc']) && isset($input['co2']) && isset($input['pm25']) && isset($input['pm10'])) {
            $success = $api->storeCompleteReading(
                $input['voc'],
                $input['co2'],
                $input['pm25'],
                $input['pm10']
            );

            http_response_code($success ? 200 : 500);
            echo json_encode([
                'success' => $success,
                'message' => $success ? 'Complete sensor data stored successfully' : 'Failed to store sensor data'
            ]);
        } elseif (isset($input['sensor_type']) && isset($input['value'])) {
            // Backward compatibility for individual sensor readings
            $success = $api->storeReading(
                $input['sensor_type'],
                $input['value'],
                $input['unit'] ?? null
            );

            http_response_code($success ? 200 : 500);
            echo json_encode([
                'success' => $success,
                'message' => $success ? 'Reading stored successfully' : 'Failed to store reading'
            ]);
        } else {
            http_response_code(400);
            echo json_encode([
                'success' => false,
                'message' => 'Missing required fields. For complete sensor data: voc, co2, pm25, pm10. For individual reading: sensor_type and value'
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
