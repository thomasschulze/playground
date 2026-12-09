// Used by scripts/check.sh: ask Google's Maven Central mirror first to dodge HTTP 429 from Maven Central.
val mirror = "https://maven-central.storage-download.googleapis.com/maven2/"
beforeSettings {
    pluginManagement.repositories { maven(mirror) }
    dependencyResolutionManagement.repositories { maven(mirror) }
}
allprojects {
    buildscript.repositories { maven(mirror) }
}
