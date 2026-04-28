package com.hotelcrisis.app

import android.annotation.SuppressLint
import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothManager
import android.bluetooth.le.AdvertiseCallback
import android.bluetooth.le.AdvertiseData
import android.bluetooth.le.AdvertiseSettings
import android.bluetooth.le.ScanCallback
import android.bluetooth.le.ScanFilter
import android.bluetooth.le.ScanResult
import android.bluetooth.le.ScanSettings
import android.content.Context
import android.os.ParcelUuid
import android.util.Log
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap

class BleManager(private val context: Context, private val onAlertReceived: (String, String, String) -> Unit) {

    private val bluetoothManager: BluetoothManager = context.getSystemService(Context.BLUETOOTH_SERVICE) as BluetoothManager
    private val bluetoothAdapter: BluetoothAdapter? = bluetoothManager.adapter
    
    // Custom UUID for the crisis app
    private val CRISIS_SERVICE_UUID = ParcelUuid(UUID.fromString("0000180F-0000-1000-8000-00805f9b34fb"))
    private val TAG = "BleManager"

    // Deduplication cache: Map of AlertID to Timestamp
    private val seenAlerts = ConcurrentHashMap<String, Long>()

    private val advertiseCallback = object : AdvertiseCallback() {
        override fun onStartSuccess(settingsInEffect: AdvertiseSettings?) {
            Log.d(TAG, "BLE Advertising started successfully")
        }

        override fun onStartFailure(errorCode: Int) {
            Log.e(TAG, "BLE Advertising failed: $errorCode")
        }
    }

    private val scanCallback = object : ScanCallback() {
        override fun onScanResult(callbackType: Int, result: ScanResult) {
            super.onScanResult(callbackType, result)
            val serviceData = result.scanRecord?.getServiceData(CRISIS_SERVICE_UUID)
            if (serviceData != null) {
                val message = String(serviceData)
                Log.d(TAG, "Received BLE SOS payload: $message")
                handleIncomingMeshPayload(message)
            }
        }
    }

    private fun handleIncomingMeshPayload(payload: String) {
        // Format: DeviceID|Timestamp|TTL|Location
        val parts = payload.split("|")
        if (parts.size >= 4) {
            val deviceId = parts[0]
            val timestamp = parts[1]
            val ttlStr = parts[2]
            val location = parts[3]
            
            val alertId = "$deviceId-$timestamp"
            
            // Check deduplication cache
            if (seenAlerts.containsKey(alertId)) {
                return // Already processed this alert
            }
            seenAlerts[alertId] = System.currentTimeMillis()
            
            Log.d(TAG, "New mesh alert from $deviceId at $location (TTL: $ttlStr)")
            
            // Notify UI/Network manager to send to backend
            onAlertReceived(deviceId, location, timestamp)

            // Gossip protocol: forward if TTL > 0
            val ttl = ttlStr.toIntOrNull() ?: 0
            if (ttl > 0) {
                val newTtl = ttl - 1
                Log.d(TAG, "Relaying alert with new TTL: $newTtl")
                startAdvertisingSos(deviceId, location, newTtl, timestamp)
            }
        }
    }

    @SuppressLint("MissingPermission")
    fun startAdvertisingSos(deviceId: String, location: String, ttl: Int = 3, timestamp: String = System.currentTimeMillis().toString()) {
        val advertiser = bluetoothAdapter?.bluetoothLeAdvertiser ?: return
        
        val settings = AdvertiseSettings.Builder()
            .setAdvertiseMode(AdvertiseSettings.ADVERTISE_MODE_LOW_LATENCY)
            .setTxPowerLevel(AdvertiseSettings.ADVERTISE_TX_POWER_HIGH)
            .setConnectable(false)
            .build()

        // Shorten deviceId for payload size constraints
        val shortId = if (deviceId.length > 4) deviceId.substring(0, 4) else deviceId
        val shortLoc = if (location.length > 8) location.substring(0, 8) else location
        val payload = "$shortId|$timestamp|$ttl|$shortLoc"
        
        // Ensure payload is < 31 bytes
        val payloadBytes = payload.take(20).toByteArray() // Service UUID takes space

        val data = AdvertiseData.Builder()
            .setIncludeDeviceName(false)
            .addServiceUuid(CRISIS_SERVICE_UUID)
            .addServiceData(CRISIS_SERVICE_UUID, payloadBytes)
            .build()

        advertiser.startAdvertising(settings, data, advertiseCallback)
    }

    @SuppressLint("MissingPermission")
    fun startScanning() {
        val scanner = bluetoothAdapter?.bluetoothLeScanner ?: return
        
        val filter = ScanFilter.Builder()
            .setServiceUuid(CRISIS_SERVICE_UUID)
            .build()

        val settings = ScanSettings.Builder()
            .setScanMode(ScanSettings.SCAN_MODE_LOW_LATENCY)
            .build()

        scanner.startScan(listOf(filter), settings, scanCallback)
    }
}
