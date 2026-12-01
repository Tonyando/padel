import Foundation

let directory = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
defer { try? FileManager.default.removeItem(at: directory) }
let store = PadelStorage(directory: directory)

func require(_ condition: Bool, _ message: String) {
    if !condition { fatalError(message) }
}

let initial = try store.read()
require(initial == nil, "Fresh installation should have no saved game")
let state = #"{"players":["Анна","Борис","Вера","Глеб"],"activeGames":[{"scoreDraft":"13"}],"archive":[]}"#
try store.save(state)
let resumed = try PadelStorage(directory: directory).read()
require(resumed == Data(state.utf8), "A new instance must load the saved draft and roster")
do {
    try store.save("[]")
    fatalError("A malformed state must be rejected")
} catch PadelStorage.Error.invalidState {}
let afterInvalidSave = try store.read()
require(afterInvalidSave == resumed, "A rejected save must not overwrite valid data")
let export = try store.export(state)
defer { try? FileManager.default.removeItem(at: export.deletingLastPathComponent()) }
let exportedData = try Data(contentsOf: export)
require(export.pathExtension == "json" && exportedData == resumed, "The backup must match the saved state")
print("Native save, restoration after reopen, and backup verified.")
