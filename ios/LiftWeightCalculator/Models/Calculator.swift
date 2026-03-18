import SwiftUI

// MARK: - Enums

enum Unit: String, CaseIterable, Codable {
    case kg, lb

    var label: String { rawValue }

    var defaultBarWeight: Double {
        switch self {
        case .kg: return 20.0
        case .lb: return 45.0
        }
    }

    var maxWeight: Double {
        switch self {
        case .kg: return 1000.0
        case .lb: return 2200.0
        }
    }
}

enum InputMode: String, CaseIterable, Codable {
    case total
    case perside

    var label: String {
        switch self {
        case .total: return "Total"
        case .perside: return "Per Side"
        }
    }
}

// MARK: - Models

struct PlateEntry: Identifiable, Codable, Equatable {
    var id: Double { weight }
    var weight: Double
    var quantity: Int

    var color: Color {
        PlateColors.color(for: weight)
    }
}

struct PlateResult: Identifiable, Equatable {
    var id: Double { weight }
    var weight: Double
    var count: Int
    var color: Color
}

enum CalculationResult: Equatable {
    case success(plates: [PlateResult], totalWeight: Double, perSideWeight: Double)
    case error(message: String)

    static func == (lhs: CalculationResult, rhs: CalculationResult) -> Bool {
        switch (lhs, rhs) {
        case (.success(let lp, let lt, let ls), .success(let rp, let rt, let rs)):
            return lp == rp && lt == rt && ls == rs
        case (.error(let lm), .error(let rm)):
            return lm == rm
        default:
            return false
        }
    }
}

// MARK: - Plate Colors

struct PlateColors {
    static let map: [Double: Color] = [
        45:    Color(hex: "#FF453A"),
        35:    Color(hex: "#0A84FF"),
        25:    Color(hex: "#FFD60A"),
        20:    Color(hex: "#FF9F0A"),
        15:    Color(hex: "#FFD60A"),
        10:    Color(hex: "#30D158"),
        5:     Color(hex: "#BF5AF2"),
        2.5:   Color(hex: "#5AC8FA"),
        1.25:  Color(hex: "#8E8E93"),
        0.5:   Color(hex: "#A2845E"),
        0.25:  Color(hex: "#FF375F"),
    ]

    static func color(for weight: Double) -> Color {
        map[weight] ?? Color(hex: "#8E8E93")
    }
}

// MARK: - Default Inventories

let DEFAULT_KG_INVENTORY: [PlateEntry] = [
    PlateEntry(weight: 25, quantity: 4),
    PlateEntry(weight: 20, quantity: 4),
    PlateEntry(weight: 15, quantity: 2),
    PlateEntry(weight: 10, quantity: 4),
    PlateEntry(weight: 5,  quantity: 4),
    PlateEntry(weight: 2.5, quantity: 4),
    PlateEntry(weight: 1.25, quantity: 4),
]

let DEFAULT_LB_INVENTORY: [PlateEntry] = [
    PlateEntry(weight: 45, quantity: 4),
    PlateEntry(weight: 35, quantity: 2),
    PlateEntry(weight: 25, quantity: 4),
    PlateEntry(weight: 10, quantity: 4),
    PlateEntry(weight: 5,  quantity: 4),
    PlateEntry(weight: 2.5, quantity: 4),
]

let MAX_PLATES_PER_SIDE = 10

// MARK: - Calculate Function

func calculate(
    targetTotal: Double,
    barWeight: Double,
    inventory: [PlateEntry],
    unit: Unit
) -> CalculationResult {
    let maxTotalWeight = unit.maxWeight
    let unitLabel = unit.label

    if targetTotal > maxTotalWeight {
        return .error(message: "Target exceeds maximum weight of \(formatWeight(maxTotalWeight)) \(unitLabel)")
    }

    if targetTotal < barWeight {
        return .error(message: "Target must be at least bar weight \(formatWeight(barWeight)) \(unitLabel)")
    }

    let perSide = (targetTotal - barWeight) / 2.0

    if perSide < 0.001 {
        return .success(plates: [], totalWeight: targetTotal, perSideWeight: 0)
    }

    let sorted = inventory.filter { $0.quantity > 0 }.sorted { $0.weight > $1.weight }

    var remaining = perSide
    var usedPlates: [PlateResult] = []

    for plate in sorted {
        if remaining <= 0.001 { break }
        let maxCount = Int(remaining / plate.weight)
        let count = min(maxCount, plate.quantity)
        if count > 0 {
            remaining -= Double(count) * plate.weight
            usedPlates.append(PlateResult(
                weight: plate.weight,
                count: count,
                color: plate.color
            ))
        }
    }

    let leftover = (remaining * 1000).rounded() / 1000

    if leftover > 0.001 {
        let shortBy = leftover * 2
        let closest = targetTotal - shortBy
        return .error(message: "Cannot reach \(formatWeight(targetTotal)) — \(formatWeight(shortBy)) short. Closest: \(formatWeight(closest)) \(unitLabel)")
    }

    let totalPlatesPerSide = usedPlates.reduce(0) { $0 + $1.count }
    if totalPlatesPerSide > MAX_PLATES_PER_SIDE {
        return .error(message: "Too many plates: \(totalPlatesPerSide) per side exceeds maximum of \(MAX_PLATES_PER_SIDE)")
    }

    let actualTotal = barWeight + perSide * 2
    return .success(plates: usedPlates, totalWeight: actualTotal, perSideWeight: perSide)
}

// MARK: - Helpers

func formatWeight(_ w: Double) -> String {
    if w == w.rounded() {
        return String(Int(w))
    }
    // Show up to 2 decimal places, trim trailing zeros
    let s = String(format: "%.2f", w)
    if s.hasSuffix("0") {
        return String(format: "%.1f", w)
    }
    return s
}

// MARK: - Color Hex Extension

extension Color {
    init(hex: String) {
        let hex = hex.trimmingCharacters(in: CharacterSet.alphanumerics.inverted)
        var int: UInt64 = 0
        Scanner(string: hex).scanHexInt64(&int)
        let a, r, g, b: UInt64
        switch hex.count {
        case 3:
            (a, r, g, b) = (255, (int >> 8) * 17, (int >> 4 & 0xF) * 17, (int & 0xF) * 17)
        case 6:
            (a, r, g, b) = (255, int >> 16, int >> 8 & 0xFF, int & 0xFF)
        case 8:
            (a, r, g, b) = (int >> 24, int >> 16 & 0xFF, int >> 8 & 0xFF, int & 0xFF)
        default:
            (a, r, g, b) = (255, 0, 0, 0)
        }
        self.init(
            .sRGB,
            red: Double(r) / 255,
            green: Double(g) / 255,
            blue: Double(b) / 255,
            opacity: Double(a) / 255
        )
    }
}
