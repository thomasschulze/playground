package com.e39dash.app.feature.dashboard

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextOverflow
import com.e39dash.app.R
import com.e39dash.app.core.ui.DashAlarm
import com.e39dash.app.core.ui.DashCard
import com.e39dash.app.core.ui.DashEyebrow
import com.e39dash.app.core.ui.DashHairline
import com.e39dash.app.core.ui.DashInk
import com.e39dash.app.core.ui.DashInkSubtle
import com.e39dash.app.core.ui.DashInkTertiary
import com.e39dash.app.core.ui.DashPreviewSurface
import com.e39dash.app.core.ui.DashSecure
import com.e39dash.app.core.ui.DashSpacing
import com.e39dash.app.core.ui.DashWarning
import com.e39dash.app.core.ui.PreviewDashComponents
import com.e39dash.app.domain.GaugeLevel

/** One live value. Threshold levels colour the number and the border; unconfirmed channels say so. */
@Composable
fun MetricTile(
    label: String,
    value: String,
    unit: String,
    modifier: Modifier = Modifier,
    level: GaugeLevel = GaugeLevel.NORMAL,
    isUnverified: Boolean = false,
) {
    val accent = level.accentColor()
    DashCard(modifier = modifier, borderColor = level.borderColor()) {
        TileHeader(label = label, isUnverified = isUnverified)
        Row(verticalAlignment = Alignment.Bottom, horizontalArrangement = Arrangement.spacedBy(DashSpacing.Tight)) {
            Text(value, style = MaterialTheme.typography.displayMedium, color = accent, maxLines = 1)
            Text(unit, style = MaterialTheme.typography.bodyMedium, color = DashInkSubtle, maxLines = 1)
        }
        if (level != GaugeLevel.NORMAL) {
            Text(stringResource(level.labelRes()), style = MaterialTheme.typography.bodySmall, color = accent)
        }
    }
}

/** Actual versus target, e.g. a VANOS camshaft position. */
@Composable
fun TargetTile(
    label: String,
    actual: String,
    target: String,
    unit: String,
    modifier: Modifier = Modifier,
    isUnverified: Boolean = false,
) {
    DashCard(modifier = modifier) {
        TileHeader(label = label, isUnverified = isUnverified)
        Text(
            stringResource(R.string.tile_actual_fmt, actual, unit),
            style = MaterialTheme.typography.headlineMedium,
            color = DashInk,
            maxLines = 1,
        )
        Text(
            stringResource(R.string.tile_target_fmt, target, unit),
            style = MaterialTheme.typography.bodyMedium,
            color = DashInkSubtle,
            maxLines = 1,
        )
    }
}

@Composable
private fun TileHeader(label: String, isUnverified: Boolean) {
    Row(
        horizontalArrangement = Arrangement.spacedBy(DashSpacing.Small),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        DashEyebrow(text = label, modifier = Modifier.weight(1f, fill = false))
        if (isUnverified) {
            Text(
                stringResource(R.string.tile_unverified),
                style = MaterialTheme.typography.labelSmall,
                color = DashInkTertiary,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
    }
}

private fun GaugeLevel.accentColor(): Color = when (this) {
    GaugeLevel.COLD -> DashSecure
    GaugeLevel.NORMAL -> DashInk
    GaugeLevel.WARNING -> DashWarning
    GaugeLevel.ALARM -> DashAlarm
}

private fun GaugeLevel.borderColor(): Color = when (this) {
    GaugeLevel.WARNING -> DashWarning
    GaugeLevel.ALARM -> DashAlarm
    else -> DashHairline
}

private fun GaugeLevel.labelRes(): Int = when (this) {
    GaugeLevel.COLD -> R.string.level_cold
    GaugeLevel.NORMAL -> R.string.level_normal
    GaugeLevel.WARNING -> R.string.level_warning
    GaugeLevel.ALARM -> R.string.level_alarm
}

@PreviewDashComponents
@Composable
private fun MetricTilePreview() {
    DashPreviewSurface {
        MetricTile(label = "Kühlmittel", value = "92", unit = "°C")
        MetricTile(label = "Kühlmittel", value = "48", unit = "°C", level = GaugeLevel.COLD)
        MetricTile(label = "Batterie", value = "12,1", unit = "V", level = GaugeLevel.ALARM)
        MetricTile(label = "Geschwindigkeit", value = "0", unit = "km/h", isUnverified = true)
        TargetTile(label = "VANOS Einlass", actual = "118,5", target = "119,3", unit = "°KW", isUnverified = true)
    }
}
