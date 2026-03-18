import SwiftUI

struct BarbellView: View {
    let result: CalculationResult
    let unit: Unit

    // Layout constants
    private let barHeight: CGFloat = 16
    private let collarWidth: CGFloat = 18
    private let collarHeight: CGFloat = 36
    private let sleeveWidth: CGFloat = 110
    private let centerHandleWidth: CGFloat = 90
    private let platePadding: CGFloat = 2
    private let maxPlateHeight: CGFloat = 130
    private let minPlateHeight: CGFloat = 30
    private let maxPlateWidth: CGFloat = 22

    var body: some View {
        VStack(spacing: 16) {
            GeometryReader { geo in
                switch result {
                case .success(let plates, let totalWeight, let perSideWeight):
                    barbellBody(
                        plates: plates,
                        totalWeight: totalWeight,
                        perSideWeight: perSideWeight,
                        size: geo.size
                    )
                case .error(let message):
                    errorView(message: message, size: geo.size)
                }
            }
        }
    }

    // MARK: - Barbell Body

    private func barbellBody(plates: [PlateResult], totalWeight: Double, perSideWeight: Double, size: CGSize) -> some View {
        VStack(spacing: 12) {
            // Barbell graphic
            ZStack(alignment: .center) {
                // Center bar
                HStack(spacing: 0) {
                    // Left sleeve
                    Rectangle()
                        .fill(Color.white.opacity(0.15))
                        .frame(width: sleeveWidth, height: barHeight * 0.7)

                    // Left collar
                    RoundedRectangle(cornerRadius: 3)
                        .fill(Color.white.opacity(0.25))
                        .frame(width: collarWidth, height: collarHeight)

                    // Left plates
                    HStack(spacing: platePadding) {
                        ForEach(plates.reversed()) { plate in
                            plateStack(plate: plate, mirrored: true)
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .trailing)

                    // Center handle
                    ZStack {
                        Rectangle()
                            .fill(
                                LinearGradient(
                                    colors: [
                                        Color.white.opacity(0.3),
                                        Color.white.opacity(0.15),
                                        Color.white.opacity(0.3),
                                    ],
                                    startPoint: .leading,
                                    endPoint: .trailing
                                )
                            )
                            .frame(width: centerHandleWidth, height: barHeight)
                        // Knurling lines
                        HStack(spacing: 6) {
                            ForEach(0..<8, id: \.self) { _ in
                                Rectangle()
                                    .fill(Color.black.opacity(0.3))
                                    .frame(width: 1, height: barHeight)
                            }
                        }
                        .frame(width: centerHandleWidth)
                    }

                    // Right plates
                    HStack(spacing: platePadding) {
                        ForEach(plates) { plate in
                            plateStack(plate: plate, mirrored: false)
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)

                    // Right collar
                    RoundedRectangle(cornerRadius: 3)
                        .fill(Color.white.opacity(0.25))
                        .frame(width: collarWidth, height: collarHeight)

                    // Right sleeve
                    Rectangle()
                        .fill(Color.white.opacity(0.15))
                        .frame(width: sleeveWidth, height: barHeight * 0.7)
                }
                .frame(height: maxPlateHeight + 40)
            }
            .frame(maxWidth: .infinity)
            .frame(height: maxPlateHeight + 60)
            .clipped()

            // Stats or empty message
            if plates.isEmpty {
                Text("Empty bar — no plates needed")
                    .font(.system(size: 14, weight: .medium))
                    .foregroundColor(Color(hex: "#EBEBF5").opacity(0.6))
                    .padding(.top, 4)
            } else {
                HStack(spacing: 24) {
                    statLabel(value: formatWeight(perSideWeight), unit: unit.label, subtitle: "per side")
                    Rectangle()
                        .fill(Color.white.opacity(0.15))
                        .frame(width: 1, height: 30)
                    statLabel(value: formatWeight(totalWeight), unit: unit.label, subtitle: "total")
                }
                .padding(.top, 4)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .center)
    }

    // MARK: - Plate Stack Column

    private func plateStack(plate: PlateResult, mirrored: Bool) -> some View {
        let h = plateHeight(for: plate.weight)
        let w = plateWidth(count: plate.count)

        return ZStack {
            // Shadow stack offset
            ForEach(0..<min(plate.count, 4), id: \.self) { i in
                let offset: CGFloat = mirrored ? CGFloat(i) * 1.5 : CGFloat(-i) * 1.5
                RoundedRectangle(cornerRadius: 3)
                    .fill(plate.color.opacity(0.6))
                    .frame(width: w, height: h)
                    .offset(x: offset)
            }
            // Front plate
            RoundedRectangle(cornerRadius: 3)
                .fill(
                    LinearGradient(
                        colors: [plate.color, plate.color.opacity(0.75)],
                        startPoint: mirrored ? .leading : .trailing,
                        endPoint: mirrored ? .trailing : .leading
                    )
                )
                .frame(width: w, height: h)
                .overlay(
                    RoundedRectangle(cornerRadius: 3)
                        .stroke(Color.white.opacity(0.35), lineWidth: 1)
                )
            // Weight label
            Text(formatWeight(plate.weight))
                .font(.system(size: 7, weight: .bold))
                .foregroundColor(.white)
                .rotationEffect(.degrees(-90))
                .lineLimit(1)
                .minimumScaleFactor(0.5)
        }
        .frame(width: w + 4, height: h)
        .transition(.asymmetric(
            insertion: .scale(scale: 0.5, anchor: mirrored ? .trailing : .leading).combined(with: .opacity),
            removal: .scale(scale: 0.5, anchor: mirrored ? .trailing : .leading).combined(with: .opacity)
        ))
        .animation(.spring(response: 0.4, dampingFraction: 0.7), value: plate.count)
    }

    // MARK: - Error View

    private func errorView(message: String, size: CGSize) -> some View {
        VStack(spacing: 12) {
            Image(systemName: "exclamationmark.triangle.fill")
                .font(.system(size: 32))
                .foregroundColor(Color(hex: "#FF453A"))
            Text(message)
                .font(.system(size: 14, weight: .medium))
                .foregroundColor(Color(hex: "#FF453A"))
                .multilineTextAlignment(.center)
                .padding(.horizontal, 24)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }

    // MARK: - Helpers

    private func plateHeight(for weight: Double) -> CGFloat {
        // Scale height logarithmically between min and max plate heights
        let maxW: Double = 45
        let minW: Double = 0.25
        let ratio = (log(weight) - log(minW)) / (log(maxW) - log(minW))
        return minPlateHeight + CGFloat(ratio) * (maxPlateHeight - minPlateHeight)
    }

    private func plateWidth(count: Int) -> CGFloat {
        let base: CGFloat = 14
        let extra: CGFloat = min(CGFloat(count - 1), 3) * 1.5
        return min(base + extra, maxPlateWidth)
    }

    private func statLabel(value: String, unit: String, subtitle: String) -> some View {
        VStack(spacing: 2) {
            HStack(alignment: .lastTextBaseline, spacing: 3) {
                Text(value)
                    .font(.system(size: 20, weight: .bold))
                    .foregroundColor(.white)
                Text(unit)
                    .font(.system(size: 12, weight: .medium))
                    .foregroundColor(Color(hex: "#EBEBF5").opacity(0.6))
            }
            Text(subtitle)
                .font(.system(size: 11))
                .foregroundColor(Color(hex: "#EBEBF5").opacity(0.4))
        }
    }
}
