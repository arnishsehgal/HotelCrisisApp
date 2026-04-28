package com.hotelcrisis.app

import android.Manifest
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.widget.Button
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat

class MainActivity : AppCompatActivity() {

    private lateinit var btnMedical: Button
    private lateinit var btnFire: Button
    private lateinit var btnSecurity: Button
    private lateinit var tvStatus: TextView
    private lateinit var tvAlerts: TextView

    private lateinit var bleManager: BleManager
    private lateinit var networkManager: NetworkManager
    private lateinit var deviceId: String

    private val PERMISSION_REQUEST_CODE = 101

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        btnMedical = findViewById(R.id.btnMedical)
        btnFire = findViewById(R.id.btnFire)
        btnSecurity = findViewById(R.id.btnSecurity)
        tvStatus = findViewById(R.id.tvStatus)
        tvAlerts = findViewById(R.id.tvAlerts)

        deviceId = Settings.Secure.getString(contentResolver, Settings.Secure.ANDROID_ID)

        bleManager = BleManager(this) { senderId, location, timestamp ->
            runOnUiThread {
                updateAlerts("Mesh Alert: $senderId at $location")
                // Forward mesh alert to backend if we have a connection (Acting as an Edge Node)
                networkManager.sendSos(senderId, "MESH_RELAY_SOS", location, timestamp)
            }
        }

        networkManager = NetworkManager { alertMessage ->
            runOnUiThread {
                updateAlerts(alertMessage)
            }
        }

        networkManager.connect()

        btnMedical.setOnClickListener { triggerSos("MEDICAL") }
        btnFire.setOnClickListener { triggerSos("FIRE") }
        btnSecurity.setOnClickListener { triggerSos("SECURITY") }

        checkAndRequestPermissions()
    }

    private fun triggerSos(type: String) {
        tvStatus.text = "Status: $type ALERT SENT"
        tvStatus.setTextColor(android.graphics.Color.RED)
        
        val currentLocation = "Room 404" // Mock location, to be replaced with BLE beacon indoor pos
        
        // 1. Send via Internet to Backend
        networkManager.sendSos(deviceId, type, currentLocation)
        
        // 2. Broadcast via BLE Mesh (Gossip)
        bleManager.startAdvertisingSos(deviceId, currentLocation) // Note: Need to update payload for type
        
        updateAlerts("You triggered a $type SOS.")
    }

    private fun updateAlerts(message: String) {
        val currentText = tvAlerts.text.toString()
        if (currentText == "No active alerts.") {
            tvAlerts.text = message
        } else {
            tvAlerts.text = "$message\n$currentText"
        }
    }

    private fun checkAndRequestPermissions() {
        val permissions = mutableListOf<String>()

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            permissions.add(Manifest.permission.BLUETOOTH_SCAN)
            permissions.add(Manifest.permission.BLUETOOTH_ADVERTISE)
            permissions.add(Manifest.permission.BLUETOOTH_CONNECT)
        } else {
            permissions.add(Manifest.permission.ACCESS_FINE_LOCATION)
        }

        val neededPermissions = permissions.filter {
            ContextCompat.checkSelfPermission(this, it) != PackageManager.PERMISSION_GRANTED
        }

        if (neededPermissions.isNotEmpty()) {
            ActivityCompat.requestPermissions(this, neededPermissions.toTypedArray(), PERMISSION_REQUEST_CODE)
        } else {
            // Start scanning for BLE SOS beacons automatically if we have permissions
            bleManager.startScanning()
        }
    }

    override fun onRequestPermissionsResult(
        requestCode: Int,
        permissions: Array<out String>,
        grantResults: IntArray
    ) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == PERMISSION_REQUEST_CODE) {
            if (grantResults.isNotEmpty() && grantResults.all { it == PackageManager.PERMISSION_GRANTED }) {
                bleManager.startScanning()
            } else {
                updateAlerts("System Warning: BLE Permissions Denied. Mesh disabled.")
            }
        }
    }

    override fun onDestroy() {
        super.onDestroy()
        networkManager.disconnect()
    }
}
