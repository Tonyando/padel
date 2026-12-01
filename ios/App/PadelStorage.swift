import Foundation

struct PadelStorage {
    enum Error: Swift.Error {
        case invalidState
    }

    let directory: URL

    private var stateURL: URL { directory.appendingPathComponent("games.json") }

    func read() throws -> Data? {
        do {
            let data = try Data(contentsOf: stateURL)
            try validate(data)
            return data
        } catch let error as CocoaError where error.code == .fileReadNoSuchFile {
            return nil
        }
    }

    func save(_ json: String) throws {
        let data = Data(json.utf8)
        try validate(data)
        try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        try data.write(to: stateURL, options: .atomic)
    }

    func export(_ json: String) throws -> URL {
        let data = Data(json.utf8)
        try validate(data)
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        let file = folder.appendingPathComponent("padel-club-backup.json")
        try data.write(to: file, options: .atomic)
        return file
    }

    private func validate(_ data: Data) throws {
        guard let value = try JSONSerialization.jsonObject(with: data) as? [String: Any],
              value["players"] is [String], value["activeGames"] is [Any], value["archive"] is [Any] else {
            throw Error.invalidState
        }
    }
}
