// Palette constants are design tokens named like Compose colors (DashPalette.Canvas),
// not SCREAMING_SNAKE_CASE.
@file:Suppress("ktlint:standard:property-naming")

package com.e39dash.app.core.ui

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp

/**
 * Colour tokens after the Linear design system (DESIGN.md): a near-black canvas,
 * a four-step surface ladder with hairline borders, light grey ink and lavender
 * as the single accent for the primary action, focus and selection.
 *
 * Exception, as Linear's own product UI allows for status colours: [Warning] and
 * [Alarm] mark threshold states of a gauge and nothing else.
 */
object DashPalette {
    const val Canvas: Long = 0xFF010102
    const val Surface1: Long = 0xFF0F1011
    const val Surface2: Long = 0xFF141516
    const val Surface3: Long = 0xFF18191A
    const val Hairline: Long = 0xFF23252A
    const val HairlineStrong: Long = 0xFF34343A
    const val Ink: Long = 0xFFF7F8F8
    const val InkMuted: Long = 0xFFD0D6E0
    const val InkSubtle: Long = 0xFF8A8F98
    const val InkTertiary: Long = 0xFF62666D
    const val Primary: Long = 0xFF5E6AD2
    const val PrimaryFocus: Long = 0xFF5E69D1
    const val Secure: Long = 0xFF7A7FAD
    const val Success: Long = 0xFF27A644
    const val Warning: Long = 0xFFD9A13B
    const val Alarm: Long = 0xFFE5484D
}

val DashCanvas = Color(DashPalette.Canvas)
val DashSurface1 = Color(DashPalette.Surface1)
val DashSurface2 = Color(DashPalette.Surface2)
val DashSurface3 = Color(DashPalette.Surface3)
val DashHairline = Color(DashPalette.Hairline)
val DashHairlineStrong = Color(DashPalette.HairlineStrong)
val DashInk = Color(DashPalette.Ink)
val DashInkMuted = Color(DashPalette.InkMuted)
val DashInkSubtle = Color(DashPalette.InkSubtle)
val DashInkTertiary = Color(DashPalette.InkTertiary)
val DashPrimary = Color(DashPalette.Primary)
val DashSecure = Color(DashPalette.Secure)
val DashSuccess = Color(DashPalette.Success)
val DashWarning = Color(DashPalette.Warning)
val DashAlarm = Color(DashPalette.Alarm)

private val DashColors = darkColorScheme(
    primary = DashPrimary,
    onPrimary = Color(0xFFFFFFFF),
    secondary = DashSurface2,
    onSecondary = DashInk,
    background = DashCanvas,
    onBackground = DashInk,
    surface = DashSurface1,
    onSurface = DashInk,
    surfaceVariant = DashSurface2,
    onSurfaceVariant = DashInkSubtle,
    outline = DashHairline,
    outlineVariant = DashHairlineStrong,
    error = DashAlarm,
)

// Linear's custom face is not distributable; the platform sans with Linear's
// negative display tracking is the documented substitute. Tabular figures keep
// changing numbers from jittering.
private val Tabular = "tnum"

private val DashTypography = Typography(
    displayLarge = TextStyle(
        fontSize = 56.sp,
        lineHeight = 62.sp,
        fontWeight = FontWeight.SemiBold,
        letterSpacing = (-1.8).sp,
        fontFeatureSettings = Tabular,
    ),
    displayMedium = TextStyle(
        fontSize = 40.sp,
        lineHeight = 46.sp,
        fontWeight = FontWeight.SemiBold,
        letterSpacing = (-1.0).sp,
        fontFeatureSettings = Tabular,
    ),
    headlineMedium = TextStyle(
        fontSize = 28.sp,
        lineHeight = 34.sp,
        fontWeight = FontWeight.SemiBold,
        letterSpacing = (-0.6).sp,
    ),
    titleLarge = TextStyle(
        fontSize = 22.sp,
        lineHeight = 28.sp,
        fontWeight = FontWeight.Medium,
        letterSpacing = (-0.4).sp,
    ),
    titleMedium = TextStyle(
        fontSize = 20.sp,
        lineHeight = 28.sp,
        fontWeight = FontWeight.Normal,
        letterSpacing = (-0.2).sp,
    ),
    bodyLarge = TextStyle(fontSize = 16.sp, lineHeight = 24.sp, letterSpacing = (-0.05).sp),
    bodyMedium = TextStyle(fontSize = 14.sp, lineHeight = 21.sp),
    bodySmall = TextStyle(fontSize = 12.sp, lineHeight = 17.sp),
    labelLarge = TextStyle(fontSize = 14.sp, lineHeight = 17.sp, fontWeight = FontWeight.Medium),
    labelMedium = TextStyle(
        fontSize = 13.sp,
        lineHeight = 17.sp,
        fontWeight = FontWeight.Medium,
        letterSpacing = 0.4.sp,
    ),
    labelSmall = TextStyle(fontSize = 12.sp, lineHeight = 17.sp, fontFamily = FontFamily.Monospace),
)

@Composable
fun DashTheme(content: @Composable () -> Unit) {
    MaterialTheme(colorScheme = DashColors, typography = DashTypography, content = content)
}
