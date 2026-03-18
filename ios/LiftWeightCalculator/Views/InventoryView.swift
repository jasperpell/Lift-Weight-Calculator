import SwiftUI
import UIKit

struct InventoryView: View {
    @EnvironmentObject var store: CalculatorStore

    @State private var showAddAlert = false
    @State private var addPlateInput = ""
    @State private var showResetAlert = false

    var body: some View {
        ZStack {
            AppBackground()

            VStack(spacing: 0) {
                // Header
                VStack(alignment: .leading, spacing: 4) {
                    Text("Plates")
                        .font(.system(size: 34, weight: .bold))
                        .foregroundColor(.white)
                    Text("\(store.inventory.count) plate \(store.inventory.count == 1 ? "type" : "types") · \(store.unit.label)")
                        .font(.system(size: 14))
                        .foregroundColor(Color(hex: "#EBEBF5").opacity(0.5))
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.horizontal, 20)
                .padding(.top, 16)
                .padding(.bottom, 12)

                // Controls row
                HStack(spacing: 10) {
                    UnitSegmentControl()

                    Spacer()

                    // Reset button
                    Button {
                        showResetAlert = true
                    } label: {
                        Label("Reset", systemImage: "arrow.counterclockwise")
                            .font(.system(size: 13, weight: .semibold))
                            .foregroundColor(Color(hex: "#FF453A"))
                            .padding(.horizontal, 12)
                            .padding(.vertical, 8)
                            .background(
                                RoundedRectangle(cornerRadius: 10)
                                    .fill(Color(hex: "#FF453A").opacity(0.15))
                                    .overlay(
                                        RoundedRectangle(cornerRadius: 10)
                                            .stroke(Color(hex: "#FF453A").opacity(0.3), lineWidth: 1)
                                    )
                            )
                    }
                    .buttonStyle(.plain)

                    // Add button
                    Button {
                        addPlateInput = ""
                        showAddAlert = true
                    } label: {
                        Image(systemName: "plus")
                            .font(.system(size: 15, weight: .bold))
                            .foregroundColor(.white)
                            .frame(width: 36, height: 36)
                            .background(
                                Circle()
                                    .fill(Color(hex: "#0A84FF"))
                            )
                    }
                    .buttonStyle(.plain)
                }
                .padding(.horizontal, 20)
                .padding(.bottom, 14)

                // Plate list
                if store.inventory.isEmpty {
                    emptyState
                } else {
                    ScrollView {
                        VStack(spacing: 0) {
                            GlassCard(cornerRadius: 16, padding: 0) {
                                VStack(spacing: 0) {
                                    ForEach(Array(store.inventory.enumerated()), id: \.element.weight) { index, plate in
                                        PlateRow(plate: plate)
                                            .padding(.horizontal, 16)
                                            .padding(.vertical, 12)

                                        if index < store.inventory.count - 1 {
                                            Divider()
                                                .background(Color.white.opacity(0.08))
                                                .padding(.leading, 48)
                                        }
                                    }
                                }
                            }
                            .padding(.horizontal, 20)

                            // Footnote
                            Text("Set how many plates you have access to. The calculator uses this to find the best combination. Tap − until it becomes a trash icon to remove a plate entirely.")
                                .font(.system(size: 12))
                                .foregroundColor(Color(hex: "#EBEBF5").opacity(0.35))
                                .multilineTextAlignment(.center)
                                .padding(.horizontal, 24)
                                .padding(.top, 16)
                                .padding(.bottom, 32)
                        }
                    }
                }
            }
        }
        .alert("Add Plate", isPresented: $showAddAlert) {
            TextField("Weight (e.g. 2.5)", text: $addPlateInput)
                .keyboardType(.decimalPad)
            Button("Add") {
                if let w = Double(addPlateInput.trimmingCharacters(in: .whitespaces)), w > 0 {
                    withAnimation(.spring(response: 0.35, dampingFraction: 0.7)) {
                        store.addPlate(w)
                    }
                }
            }
            Button("Cancel", role: .cancel) {}
        } message: {
            Text("Enter plate weight in \(store.unit.label)")
        }
        .alert("Reset Inventory?", isPresented: $showResetAlert) {
            Button("Reset", role: .destructive) {
                withAnimation(.spring(response: 0.35, dampingFraction: 0.7)) {
                    store.resetInventory()
                }
            }
            Button("Cancel", role: .cancel) {}
        } message: {
            Text("This will restore the default plate inventory for \(store.unit.label).")
        }
    }

    private var emptyState: some View {
        VStack(spacing: 16) {
            Spacer()
            Image(systemName: "scalemass")
                .font(.system(size: 48))
                .foregroundColor(Color(hex: "#EBEBF5").opacity(0.25))
            Text("No plates")
                .font(.system(size: 20, weight: .semibold))
                .foregroundColor(Color(hex: "#EBEBF5").opacity(0.5))
            Text("Tap + to add a plate weight")
                .font(.system(size: 14))
                .foregroundColor(Color(hex: "#EBEBF5").opacity(0.35))
            Spacer()
        }
        .frame(maxWidth: .infinity)
    }
}

// MARK: - PlateRow

struct PlateRow: View {
    @EnvironmentObject var store: CalculatorStore
    let plate: PlateEntry

    private let impactLight = UIImpactFeedbackGenerator(style: .light)

    var body: some View {
        HStack(spacing: 12) {
            // Color dot
            Circle()
                .fill(plate.color)
                .frame(width: 20, height: 20)
                .overlay(Circle().stroke(plate.color.opacity(0.5), lineWidth: 2).blur(radius: 2))

            // Weight label
            Text("\(formatWeight(plate.weight)) \(store.unit.label)")
                .font(.system(size: 16, weight: .semibold))
                .foregroundColor(.white)

            Spacer()

            // Quantity stepper
            HStack(spacing: 0) {
                // Minus / Trash button
                Button {
                    impactLight.impactOccurred()
                    if plate.quantity <= 2 {
                        withAnimation(.spring(response: 0.3, dampingFraction: 0.7)) {
                            store.removePlate(plate.weight)
                        }
                    } else {
                        store.updatePlateQuantity(weight: plate.weight, quantity: plate.quantity - 2)
                    }
                } label: {
                    Image(systemName: plate.quantity <= 2 ? "trash" : "minus")
                        .font(.system(size: 13, weight: .bold))
                        .foregroundColor(plate.quantity <= 2 ? Color(hex: "#FF453A") : Color(hex: "#EBEBF5").opacity(0.7))
                        .frame(width: 36, height: 36)
                }
                .buttonStyle(.plain)

                // Quantity label
                Text("\(plate.quantity)")
                    .font(.system(size: 16, weight: .semibold))
                    .foregroundColor(.white)
                    .frame(minWidth: 28)
                    .monospacedDigit()

                // Plus button
                Button {
                    impactLight.impactOccurred()
                    store.updatePlateQuantity(weight: plate.weight, quantity: plate.quantity + 2)
                } label: {
                    Image(systemName: "plus")
                        .font(.system(size: 13, weight: .bold))
                        .foregroundColor(Color(hex: "#0A84FF"))
                        .frame(width: 36, height: 36)
                }
                .buttonStyle(.plain)
            }
            .background(
                RoundedRectangle(cornerRadius: 10)
                    .fill(Color.white.opacity(0.07))
                    .overlay(
                        RoundedRectangle(cornerRadius: 10)
                            .stroke(Color.white.opacity(0.12), lineWidth: 1)
                    )
            )
        }
    }
}
