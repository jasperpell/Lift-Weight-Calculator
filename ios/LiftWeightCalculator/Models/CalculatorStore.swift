import SwiftUI
import Combine

private let DEFAULTS_KEY = "platecalc_state_v2"

// MARK: - Persisted State

private struct PersistedState: Codable {
    var unit: Unit
    var inputMode: InputMode
    var barWeight: Double
    var kgInventory: [PlateEntry]
    var lbInventory: [PlateEntry]
}

// MARK: - CalculatorStore

final class CalculatorStore: ObservableObject {

    // MARK: Published

    @Published var unit: Unit = .kg
    @Published var inputMode: InputMode = .total
    @Published var barWeight: Double = Unit.kg.defaultBarWeight
    @Published var kgInventory: [PlateEntry] = DEFAULT_KG_INVENTORY
    @Published var lbInventory: [PlateEntry] = DEFAULT_LB_INVENTORY

    /// Per-unit target strings, kept in memory only
    @Published var targetInputKg: String = ""
    @Published var targetInputLb: String = ""

    // MARK: Init

    init() {
        loadFromDefaults()
        // Initialize target inputs to the bar weight for current unit
        if targetInputKg.isEmpty {
            targetInputKg = formatWeight(barWeight)
        }
        if targetInputLb.isEmpty {
            targetInputLb = "45"
        }
    }

    // MARK: Computed

    var targetInput: String {
        unit == .kg ? targetInputKg : targetInputLb
    }

    var inventory: [PlateEntry] {
        unit == .kg ? kgInventory : lbInventory
    }

    var effectiveTarget: Double {
        let raw = Double(targetInput) ?? barWeight
        switch inputMode {
        case .total:
            return raw
        case .perside:
            return raw * 2 + barWeight
        }
    }

    var result: CalculationResult {
        calculate(
            targetTotal: effectiveTarget,
            barWeight: barWeight,
            inventory: inventory,
            unit: unit
        )
    }

    /// Heaviest plate weight in current inventory (mirrors original selectedIncrement logic)
    var heaviestPlateWeight: Double? {
        inventory
            .filter { $0.weight > 0 }
            .sorted { $0.weight > $1.weight }
            .first?.weight
    }

    /// Step size for +/- buttons: heaviest plate * 2 (one plate per side)
    var stepSize: Double {
        (heaviestPlateWeight ?? 1.25) * 2
    }

    // MARK: Actions

    func setUnit(_ u: Unit) {
        unit = u
        barWeight = u.defaultBarWeight
        persist()
    }

    func setInputMode(_ m: InputMode) {
        inputMode = m
        persist()
    }

    func setTargetInput(_ v: String) {
        if unit == .kg {
            targetInputKg = v
        } else {
            targetInputLb = v
        }
        // no persist — in-memory only
    }

    func setBarWeight(_ w: Double) {
        barWeight = w
        persist()
    }

    func incrementTarget() {
        guard heaviestPlateWeight != nil else { return }
        let current = Double(targetInput) ?? effectiveTarget
        let step: Double = inputMode == .total ? stepSize : stepSize / 2
        let next = min(unit.maxWeight, ((current + step) * 1000).rounded() / 1000)
        // Only apply increment if the new total would be achievable
        let totalTarget = inputMode == .total ? next : next * 2 + barWeight
        let trial = calculate(targetTotal: totalTarget, barWeight: barWeight, inventory: inventory, unit: unit)
        guard case .success = trial else { return }
        setTargetInput(formatWeight(next))
    }

    func decrementTarget() {
        guard heaviestPlateWeight != nil else { return }
        let current = Double(targetInput) ?? barWeight
        let step: Double = inputMode == .total ? stepSize : stepSize / 2
        let minimum: Double = inputMode == .total ? barWeight : 0
        let next = max(minimum, ((current - step) * 1000).rounded() / 1000)
        setTargetInput(formatWeight(next))
    }

    func updatePlateQuantity(weight: Double, quantity: Int) {
        if unit == .kg {
            if let idx = kgInventory.firstIndex(where: { $0.weight == weight }) {
                kgInventory[idx].quantity = max(0, quantity)
            }
        } else {
            if let idx = lbInventory.firstIndex(where: { $0.weight == weight }) {
                lbInventory[idx].quantity = max(0, quantity)
            }
        }
        persist()
    }

    func addPlate(_ weight: Double) {
        guard weight > 0 else { return }
        if unit == .kg {
            guard !kgInventory.contains(where: { $0.weight == weight }) else { return }
            kgInventory.append(PlateEntry(weight: weight, quantity: 2))
            kgInventory.sort { $0.weight > $1.weight }
        } else {
            guard !lbInventory.contains(where: { $0.weight == weight }) else { return }
            lbInventory.append(PlateEntry(weight: weight, quantity: 2))
            lbInventory.sort { $0.weight > $1.weight }
        }
        persist()
    }

    func removePlate(_ weight: Double) {
        if unit == .kg {
            kgInventory.removeAll { $0.weight == weight }
        } else {
            lbInventory.removeAll { $0.weight == weight }
        }
        persist()
    }

    func resetInventory() {
        if unit == .kg {
            kgInventory = DEFAULT_KG_INVENTORY
        } else {
            lbInventory = DEFAULT_LB_INVENTORY
        }
        persist()
    }

    // MARK: Persistence

    private func persist() {
        let state = PersistedState(
            unit: unit,
            inputMode: inputMode,
            barWeight: barWeight,
            kgInventory: kgInventory,
            lbInventory: lbInventory
        )
        if let data = try? JSONEncoder().encode(state) {
            UserDefaults.standard.set(data, forKey: DEFAULTS_KEY)
        }
    }

    private func loadFromDefaults() {
        guard let data = UserDefaults.standard.data(forKey: DEFAULTS_KEY),
              let state = try? JSONDecoder().decode(PersistedState.self, from: data) else { return }
        unit = state.unit
        inputMode = state.inputMode
        barWeight = state.barWeight
        kgInventory = state.kgInventory
        lbInventory = state.lbInventory
    }
}
