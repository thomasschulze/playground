package com.e39dash.app.feature.connect

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import com.e39dash.app.R
import com.e39dash.app.core.ui.CardEmphasis
import com.e39dash.app.core.ui.DashCard
import com.e39dash.app.core.ui.DashEyebrow
import com.e39dash.app.core.ui.DashHairline
import com.e39dash.app.core.ui.DashInk
import com.e39dash.app.core.ui.DashInkMuted
import com.e39dash.app.core.ui.DashInkSubtle
import com.e39dash.app.core.ui.DashPillToggle
import com.e39dash.app.core.ui.DashPreviewSurface
import com.e39dash.app.core.ui.DashPrimary
import com.e39dash.app.core.ui.DashPrimaryButton
import com.e39dash.app.core.ui.DashSecondaryButton
import com.e39dash.app.core.ui.DashSpacing
import com.e39dash.app.core.ui.PreviewDashComponents
import com.e39dash.app.domain.AdapterDevice
import com.e39dash.app.domain.AdapterKind
import com.e39dash.app.domain.BluetoothAvailability
import com.e39dash.app.domain.ConnectionTarget
import com.e39dash.app.domain.FailureReason
import com.e39dash.app.domain.SessionState

/**
 * Choose the adapter type and a paired device, or start the demo. Shows the
 * connection attempt and why the last one failed. Plain values and callbacks only.
 */
@Composable
fun ConnectScreen(
    sessionState: SessionState,
    availability: BluetoothAvailability,
    devices: List<AdapterDevice>,
    selectedAdapterKind: AdapterKind,
    onAdapterKindSelect: (AdapterKind) -> Unit,
    onDeviceConnect: (AdapterDevice) -> Unit,
    onDemoStart: () -> Unit,
    onPermissionRequest: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val connecting = sessionState is SessionState.Connecting
    Column(
        modifier = modifier
            .fillMaxSize()
            .safeDrawingPadding()
            .verticalScroll(rememberScrollState())
            .padding(DashSpacing.Medium),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Column(
            modifier = Modifier.widthIn(max = 560.dp).fillMaxWidth(),
            verticalArrangement = Arrangement.spacedBy(DashSpacing.Medium),
        ) {
            Column(verticalArrangement = Arrangement.spacedBy(DashSpacing.Tight)) {
                Text(
                    stringResource(R.string.app_name),
                    style = MaterialTheme.typography.headlineMedium,
                    color = DashInk,
                )
                Text(
                    stringResource(R.string.connect_subtitle),
                    style = MaterialTheme.typography.bodyMedium,
                    color = DashInkSubtle,
                )
            }
            when (sessionState) {
                is SessionState.Connecting -> ConnectingCard(sessionState.target)
                is SessionState.Failed -> FailureCard(sessionState.reason)
                else -> Unit
            }
            AdapterKindCard(
                selectedAdapterKind = selectedAdapterKind,
                onAdapterKindSelect = onAdapterKindSelect,
                enabled = !connecting,
            )
            DevicesCard(
                availability = availability,
                devices = devices,
                enabled = !connecting,
                onDeviceConnect = onDeviceConnect,
                onPermissionRequest = onPermissionRequest,
            )
            DashCard(modifier = Modifier.fillMaxWidth()) {
                DashEyebrow(stringResource(R.string.demo_title))
                Text(
                    stringResource(R.string.demo_text),
                    style = MaterialTheme.typography.bodyMedium,
                    color = DashInkMuted,
                )
                DashPrimaryButton(
                    text = stringResource(R.string.demo_start),
                    onClick = onDemoStart,
                    enabled = !connecting,
                    modifier = Modifier.fillMaxWidth(),
                )
            }
            Text(
                stringResource(R.string.fault_memory_hint),
                style = MaterialTheme.typography.bodySmall,
                color = DashInkSubtle,
            )
        }
    }
}

@Composable
private fun AdapterKindCard(
    selectedAdapterKind: AdapterKind,
    onAdapterKindSelect: (AdapterKind) -> Unit,
    enabled: Boolean,
) {
    DashCard(modifier = Modifier.fillMaxWidth()) {
        DashEyebrow(stringResource(R.string.adapter_title))
        DashPillToggle(
            options = AdapterKind.entries,
            selected = selectedAdapterKind,
            onSelect = onAdapterKindSelect,
            label = { kind ->
                when (kind) {
                    AdapterKind.DEEP_OBD -> stringResource(R.string.adapter_deep_obd)
                    AdapterKind.RAW_K_LINE -> stringResource(R.string.adapter_raw)
                }
            },
            enabled = enabled,
        )
        val hint = when (selectedAdapterKind) {
            AdapterKind.DEEP_OBD -> R.string.adapter_deep_obd_hint
            AdapterKind.RAW_K_LINE -> R.string.adapter_raw_hint
        }
        Text(stringResource(hint), style = MaterialTheme.typography.bodySmall, color = DashInkSubtle)
    }
}

@Composable
private fun DevicesCard(
    availability: BluetoothAvailability,
    devices: List<AdapterDevice>,
    enabled: Boolean,
    onDeviceConnect: (AdapterDevice) -> Unit,
    onPermissionRequest: () -> Unit,
) {
    DashCard(modifier = Modifier.fillMaxWidth()) {
        DashEyebrow(stringResource(R.string.devices_title))
        when (availability) {
            BluetoothAvailability.PERMISSION_MISSING -> {
                Text(
                    stringResource(R.string.devices_permission),
                    style = MaterialTheme.typography.bodyMedium,
                    color = DashInkMuted,
                )
                DashSecondaryButton(
                    text = stringResource(R.string.devices_permission_grant),
                    onClick = onPermissionRequest,
                )
            }

            BluetoothAvailability.DISABLED -> Muted(stringResource(R.string.devices_bluetooth_off))

            BluetoothAvailability.UNSUPPORTED -> Muted(stringResource(R.string.devices_unsupported))

            BluetoothAvailability.READY -> if (devices.isEmpty()) {
                Muted(stringResource(R.string.devices_empty))
            } else {
                devices.forEachIndexed { index, device ->
                    if (index > 0) HorizontalDivider(color = DashHairline)
                    DeviceRow(device = device, enabled = enabled, onClick = { onDeviceConnect(device) })
                }
            }
        }
    }
}

@Composable
private fun DeviceRow(device: AdapterDevice, enabled: Boolean, onClick: () -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .defaultMinSize(minHeight = DashSpacing.TouchTarget)
            .clickable(enabled = enabled, onClick = onClick)
            .padding(vertical = DashSpacing.Small),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(modifier = Modifier.weight(1f)) {
            Text(device.name, style = MaterialTheme.typography.bodyLarge, color = DashInk)
            Text(device.address, style = MaterialTheme.typography.labelSmall, color = DashInkSubtle)
        }
        Text(stringResource(R.string.device_connect), style = MaterialTheme.typography.labelLarge, color = DashPrimary)
    }
}

@Composable
private fun ConnectingCard(target: ConnectionTarget) {
    DashCard(modifier = Modifier.fillMaxWidth()) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(DashSpacing.Small),
        ) {
            CircularProgressIndicator(modifier = Modifier.size(18.dp), color = DashPrimary, strokeWidth = 2.dp)
            val name = when (target) {
                ConnectionTarget.Demo -> stringResource(R.string.demo_title)
                is ConnectionTarget.Adapter -> target.device.name
            }
            Text(
                stringResource(R.string.connecting_fmt, name),
                style = MaterialTheme.typography.bodyMedium,
                color = DashInk,
            )
        }
    }
}

@Composable
private fun FailureCard(reason: FailureReason) {
    val text = when (reason) {
        FailureReason.CONNECT_FAILED -> R.string.failure_connect
        FailureReason.ADAPTER_NOT_RECOGNISED -> R.string.failure_adapter
        FailureReason.ADAPTER_FIRMWARE_TOO_OLD -> R.string.failure_firmware
        FailureReason.DME_NOT_RESPONDING -> R.string.failure_dme
        FailureReason.LINK_LOST -> R.string.failure_lost
    }
    DashCard(modifier = Modifier.fillMaxWidth(), emphasis = CardEmphasis.NOTICE) {
        Text(stringResource(R.string.failure_title), style = MaterialTheme.typography.labelLarge, color = DashInk)
        Text(stringResource(text), style = MaterialTheme.typography.bodyMedium, color = DashInkMuted)
    }
}

@Composable
private fun Muted(text: String) {
    Text(text, style = MaterialTheme.typography.bodyMedium, color = DashInkMuted)
}

@PreviewDashComponents
@Composable
private fun ConnectScreenPreview() {
    DashPreviewSurface {
        ConnectScreen(
            sessionState = SessionState.Failed(ConnectionTarget.Demo, FailureReason.DME_NOT_RESPONDING),
            availability = BluetoothAvailability.READY,
            devices = listOf(AdapterDevice("Deep OBD", "00:1D:A5:68:98:8B")),
            selectedAdapterKind = AdapterKind.DEEP_OBD,
            onAdapterKindSelect = {},
            onDeviceConnect = {},
            onDemoStart = {},
            onPermissionRequest = {},
        )
    }
}
