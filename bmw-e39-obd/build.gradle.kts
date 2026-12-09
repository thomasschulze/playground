buildscript {
    dependencies {
        // AGP 9.x ships built-in Kotlin. This explicitly upgrades KGP to the
        // version used by the current Compose Compiler plugin.
        classpath(libs.kotlin.gradle.plugin)
    }
}

plugins {
    alias(libs.plugins.android.application) apply false
    alias(libs.plugins.kotlin.compose) apply false
    alias(libs.plugins.spotless)
}

// Formatting is checked by scripts/check.sh (spotlessCheck) and fixed with spotlessApply.
// Rules come from .editorconfig, so IDEs and ktlint agree.
spotless {
    kotlin {
        target("app/src/**/*.kt")
        ktlint(libs.versions.ktlint.get())
            .customRuleSets(listOf("io.nlopez.compose.rules:ktlint:${libs.versions.composeRules.get()}"))
    }
    kotlinGradle {
        target("*.gradle.kts", "app/*.gradle.kts", "gradle/*.gradle.kts")
        ktlint(libs.versions.ktlint.get())
    }
    format("misc") {
        target(
            fileTree(rootDir) {
                include(
                    "**/*.md",
                    "**/*.xml",
                    "**/*.json",
                    "scripts/*.sh",
                    "*.properties",
                    "gradle/*.toml",
                    ".editorconfig",
                    ".gitignore",
                )
                exclude("**/build/**", ".gradle/**", ".kotlin/**", "local.properties")
            },
        )
        trimTrailingWhitespace()
        endWithNewline()
    }
}
