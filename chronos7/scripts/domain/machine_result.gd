class_name MachineResult
extends RefCounted
## Outcome of a time-machine command: accepted, or refused with a reason.

enum Refusal {
	NONE,
	UNKNOWN_DESTINATION,
	ALREADY_HERE,
	VISITED,
	NEEDS_FULL_CORE,
	NO_DESTINATION,
	NO_CHARGE,
	CORE_FULL,
	ALREADY_INSERTED,
}

var ok: bool
var reason: Refusal
var origin: Destination = null
var destination: Destination = null
## Number of filled resonator slots after an insertion.
var filled := 0


static func accepted() -> MachineResult:
	var result := MachineResult.new()
	result.ok = true
	result.reason = Refusal.NONE
	return result


static func refused(why: Refusal) -> MachineResult:
	var result := MachineResult.new()
	result.ok = false
	result.reason = why
	return result
