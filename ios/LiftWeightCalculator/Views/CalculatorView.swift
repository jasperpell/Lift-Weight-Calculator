import SwiftUI
import UIKit

struct CalculatorView: View {
    @EnvironmentObject var store: CalculatorStore

    @State private var showTargetAlert = false
    @State private var alertInput = ""
    @State private var showBarWeightAlert = false
    @State private var barWeightInput = ""

    private let impactLight = UIImpactFeedbackGenerator(style: .light)
    private let impactMedium = UIImpactFeedbackGenerator(style: .medium)

    var body: some View {
        ZStack {
            AppBackground()

            VStack(spacing: 0) {
                ScrollView {
                    VStack(alignment: .leading, spacing: 20) {
                        // Heading
                        Text("Calculator")
                            .font(.system(size: 34, weight: .bold))
                            .foregroundColor(.white)
                            .padding(.top, 16)
                            .padding(.horizontal, 20)

                        // Unit + Bar Weight Row
                        HStack(spacing: 12) {
                            // Unit selector
                            VStack(alignment: .leading, spacing: 6) {
                                Text("UNIT")
                                    .font(.system(size: 11, weight: .semibold))
                                    .foregroundColor(Color(hex: "#EBEBF5").opacity(0.5))
                                    .kerning(0.5)
                                UnitSegmentControl()
                            }
                            .frame(maxWidth: .infinity)

                            // Bar weight
                            VStack(alignment: .leading, spacing: 6) {
                                Text("BAR WEIGHT")
                                    .font(.system(size: 11, weight: .semibold))
                                    .foregroundColor(Color(hex: "#EBEBF5").opacity(0.5))
                                    .kerning(0.5)
                                Button {
                                    barWeightInput = formatWeight(store.barWeight)
                                    showBarWeightAlert = true
                                } label: {
                                    HStack {
                                        Text(formatWeight(store.barWeight))
                                            .font(.system(size: 16, weight: .semibold))
                                            .foregroundColor(.white)
                                        Spacer()
                                        Text(store.unit.label)
                                            .font(.system(size: 13, weight: .medium))
                                            .foregroundColor(Color(hex: "#EBEBF5").opacity(0.5))
                                    }
                                    .padding(.horizontal, 12)
                                    .padding(.vertical, 10)
                                    .background(
                                        RoundedRectangle(cornerRadius: 10)
                                            .fill(Color.white.opacity(0.07))
                                            .overlay(
                                                RoundedRectangle(cornerRadius: 10)
                                                    .stroke(Color.white.opacity(0.18), lineWidth: 1)
                                            )
                                    )
                                }
                                .buttonStyle(.plain)
                            }
                            .frame(maxWidth: .infinity)
                        }
                        .padding(.horizontal, 20)

                        // Input mode toggle
                        VStack(alignment: .leading, spacing: 6) {
                            Text("INPUT MODE")
                                .font(.system(size: 11, weight: .semibold))
                                .foregroundColor(Color(hex: "#EBEBF5").opacity(0.5))
                                .kerning(0.5)
                            SegmentControl(
                                options: InputMode.allCases,
                                label: { $0.label },
                                selected: Binding(
                                    get: { store.inputMode },
                                    set: { store.setInputMode($0) }
                                )
                            )
                        }
                        .padding(.horizontal, 20)

                        // Barbell visual
                        GlassCard(cornerRadius: 20, padding: 12) {
                            BarbellView(result: store.result, unit: store.unit)
                                .frame(height: 260)
                        }
                        .padding(.horizontal, 20)
                        .animation(.spring(response: 0.4, dampingFraction: 0.75), value: store.result)

                        // Plate breakdown (if success with plates)
                        if case .success(let plates, _, _) = store.result, !plates.isEmpty {
                            plateBreakdownView(plates: plates)
                                .padding(.horizontal, 20)
                        }

                        Color.clear.frame(height: 170)
                    }
                }

                // Sticky bottom panel
                bottomPanel
            }
        }
        .alert("Bar Weight", isPresented: $showBarWeightAlert) {
            TextField("Bar weight", text: $barWeightInput)
                .keyboardType(.decimalPad)
            Button("Save") {
                if let v = Double(barWeightInput), v > 0 {
                    store.setBarWeight(v)
                }
            }
            Button("Cancel", role: .cancel) {}
        } message: {
            Text("Enter bar weight in \(store.unit.label)")
        }
        .alert("Target Weight", isPresented: $showTargetAlert) {
            TextField("Target weight", text: $alertInput)
                .keyboardType(.decimalPad)
            Button("Set") {
                let cleaned = alertInput.trimmingCharacters(in: .whitespaces)
                if !cleaned.isEmpty {
                    store.setTargetInput(cleaned)
                }
            }
            Button("Cancel", role: .cancel) {}
        } message: {
            Text("Enter target \(store.inputMode == .total ? "total" : "per side") weight in \(store.unit.label)")
        }
    }

    // MARK: - Bottom Panel

    private var bottomPanel: some View {
        VStack(spacing: 0) {
            Divider()
                .background(Color.white.opacity(0.1))

            VStack(spacing: 12) {
                Text(store.inputMode == .total ? "TARGET WEIGHT" : "WEIGHT PER SIDE")
                    .font(.system(size: 11, weight: .semibold))
                    .foregroundColor(Color(hex: "#EBEBF5").opacity(0.5))
                    .kerning(0.5)

                HStack(spacing: 20) {
                    // Decrement button
                    Button {
                        impactLight.impactOccurred()
                        store.decrementTarget()
                    } label: {
                        Image(systemName: "minus")
                            .font(.system(size: 20, weight: .bold))
                            .foregroundColor(.white)
                            .frame(width: 52, height: 52)
                            .background(
                                Circle()
                                    .fill(Color.white.opacity(0.1))
                                    .overlay(Circle().stroke(Color.white.opacity(0.2), lineWidth: 1))
                            )
                    }
                    .buttonStyle(.plain)

                    // Target display (tappable)
                    Button {
                        alertInput = store.targetInput
                        showTargetAlert = true
                    } label: {
                        HStack(alignment: .lastTextBaseline, spacing: 6) {
                            Text(store.targetInput.isEmpty ? "0" : store.targetInput)
                                .font(.system(size: 44, weight: .bold, design: .rounded))
                                .foregroundColor(.white)
                                .monospacedDigit()
                            Text(store.unit.label)
                                .font(.system(size: 18, weight: .medium))
                                .foregroundColor(Color(hex: "#EBEBF5").opacity(0.5))
                        }
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 8)
                        .background(
                            RoundedRectangle(cornerRadius: 14)
                                .fill(Color.white.opacity(0.05))
                        )
                    }
                    .buttonStyle(.plain)

                    // Increment button
                    Button {
                        impactLight.impactOccurred()
                        store.incrementTarget()
                    } label: {
                        Image(systemName: "plus")
                            .font(.system(size: 20, weight: .bold))
                            .foregroundColor(.white)
                            .frame(width: 52, height: 52)
                            .background(
                                Circle()
                                    .fill(Color(hex: "#0A84FF").opacity(0.8))
                                    .overlay(Circle().stroke(Color(hex: "#0A84FF"), lineWidth: 1))
                            )
                    }
                    .buttonStyle(.plain)
                }
            }
            .padding(.horizontal, 20)
            .padding(.top, 14)
            .padding(.bottom, 28)
            .background(
                Color(hex: "#06041A").opacity(0.97)
                    .ignoresSafeArea(edges: .bottom)
            )
        }
    }

    // MARK: - Plate Breakdown

    private func plateBreakdownView(plates: [PlateResult]) -> some View {
        GlassCard(cornerRadius: 16, padding: 14) {
            VStack(alignment: .leading, spacing: 10) {
                Text("PLATES PER SIDE")
                    .font(.system(size: 11, weight: .semibold))
                    .foregroundColor(Color(hex: "#EBEBF5").opacity(0.5))
                    .kerning(0.5)

                ForEach(plates) { plate in
                    HStack(spacing: 10) {
                        Circle()
                            .fill(plate.color)
                            .frame(width: 12, height: 12)
                        Text("\(formatWeight(plate.weight)) \(store.unit.label)")
                            .font(.system(size: 15, weight: .medium))
                            .foregroundColor(.white)
                        Spacer()
                        Text("×\(plate.count)")
                            .font(.system(size: 15, weight: .semibold))
                            .foregroundColor(Color(hex: "#EBEBF5").opacity(0.6))
                    }
                    if plate.weight != plates.last?.weight {
                        Divider().background(Color.white.opacity(0.08))
                    }
                }
            }
        }
    }
}
