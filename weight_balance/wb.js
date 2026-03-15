let canvas, ctx

function loadStoredValue(id) {
    const stored = localStorage.getItem(id)
    if (stored !== null) {
        document.getElementById(id).value = stored
    }
}

function storeValue(id) {
    const val = document.getElementById(id).value
    localStorage.setItem(id, val)
}

document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll("input").forEach(input => {
        loadStoredValue(input.id)

        input.addEventListener("input", () => {
            localStorage.setItem(input.id, input.value)
            calculate()
        })
    })

    canvas = document.getElementById("cgChart")
    if (canvas) {
        ctx = canvas.getContext("2d")
    }

    document.querySelectorAll("input").forEach(input => {
        input.addEventListener("input", calculate)
    })

    calculate()
})

document.querySelectorAll(".clearBtn").forEach(btn => {
    btn.addEventListener("click", () => {
        const target = document.getElementById(btn.dataset.target)
        const defaultValue = btn.dataset.value || ""

        if (!target) return

        target.value = defaultValue
        target.dispatchEvent(new Event("input"))
    })

})

const ARMS = {
    empty_arm: 39.41,
    front: 37.0,
    rear: 73.0,
    fuel: 47.8,
    baggage: 95.0
}

const MAX_GROSS = 2300
const FUEL_BURN = 8.5
const BASIC_EMPTY_WEIGHT = 1419.9
const MAX_WEIGHT = 2300
const GREEN_TEXT = "rgba(8, 122, 65, 1)"
const RED_TEXT = "rgba(239, 93, 67, 1)"
const ENVELOPE = [
    { w: BASIC_EMPTY_WEIGHT, fwd: 35.0, aft: 47 },
    { w: 1950, fwd: 35.0, aft: 47 },
    { w: 2300, fwd: 38.0, aft: 47 }
]

function value(id) { return parseFloat(document.getElementById(id).value) || 0 }

function moment(weight, arm) { return weight * arm }

function calculate() {
    let frontWeight = value("frontWeight1") + value("frontWeight2")
    let rearWeight = value("rearWeight1") + value("rearWeight2")
    let fuelGallons = value("fuelGallons")
    let fuelWeight = fuelGallons * 6
    let bagWeight = value("bagWeight")
    let enduranceHours = fuelGallons / FUEL_BURN
    let totalWeight = BASIC_EMPTY_WEIGHT + frontWeight + rearWeight + fuelWeight + bagWeight
    let totalBingoWeight = totalWeight - fuelWeight

    let totalMoment =
        moment(BASIC_EMPTY_WEIGHT, ARMS.empty_arm) +
        moment(frontWeight, ARMS.front) +
        moment(rearWeight, ARMS.rear) +
        moment(fuelWeight, ARMS.fuel) +
        moment(bagWeight, ARMS.baggage)

    let cg = totalMoment / totalWeight
    let bingoCG = (totalMoment - moment(fuelWeight, ARMS.fuel)) / totalBingoWeight

    // Update UI
    document.getElementById("totalWeight").innerText = totalWeight.toFixed(1) + " lb"
    document.getElementById("cg").innerText = cg.toFixed(2) + " in"
    document.getElementById("weightRemaining").innerText = (MAX_GROSS - totalWeight).toFixed(1) + " lb"
    document.getElementById("fuelWeight").innerText = fuelWeight.toFixed(1) + " lb"
    document.getElementById("endurance").innerText = enduranceHours.toFixed(1) + " hr"

    if (totalWeight > MAX_GROSS) {
        document.getElementById("weightRemaining").style.color = RED_TEXT
        document.getElementById("totalWeight").style.color = RED_TEXT
    } else {
        document.getElementById("weightRemaining").style.color = GREEN_TEXT
        document.getElementById("totalWeight").style.color = GREEN_TEXT
    }
    if (cg < ENVELOPE[0].fwd || cg > ENVELOPE[0].aft) {
        document.getElementById("cg").style.color = RED_TEXT
    } else {
        document.getElementById("cg").style.color = GREEN_TEXT
    }

    if (canvas) drawEnvelope(cg, totalWeight, bingoCG, totalBingoWeight)

    document.getElementById("vars-arms").innerText = "CG_ARMS = " + JSON.stringify(ARMS, null, 2)
    document.getElementById("vars-envelopes").innerText = "CG_ENVELOPES = " + JSON.stringify(ENVELOPE, null, 2)
    document.getElementById("vars-max-gross").innerText = "MAX_GROSS_LBS = " + MAX_WEIGHT
    document.getElementById("vars-fuel-burn").innerText = "FUEL_BURN_GPH = " + FUEL_BURN
    document.getElementById("vars-empty-weight").innerText = "BASIC_EMPTY_WEIGHT_LBS = " + BASIC_EMPTY_WEIGHT

    let passengerCount = 0
    if (value("frontWeight1") > 0) passengerCount += 1
    if (value("frontWeight2") > 0) passengerCount += 1
    if (value("rearWeight1") > 0) passengerCount += 1
    if (value("rearWeight2") > 0) passengerCount += 1

    writeNote(passengerCount, fuelGallons, totalWeight, enduranceHours)

    const notesEl = document.getElementById("notes")
    const copyBtn = document.getElementById("copyNotes")

    copyBtn.addEventListener("click", () => {
        const text = notesEl.innerText
        if (!text) return

        navigator.clipboard.writeText(text).then(() => {
            const originalText = copyBtn.innerText
            const originalBg = copyBtn.style.backgroundColor

            copyBtn.innerText = "Copied"
            copyBtn.style.backgroundColor = GREEN_TEXT

            setTimeout(() => {
                copyBtn.innerText = "Copy to Clipboard"
                copyBtn.style.backgroundColor = "rgba(66, 63, 125, 1)"
            }, 1500)
        }).catch(err => {
            console.error("Clipboard error:", err)
        })
    })
}

function drawEnvelope(cg, weight, bingoCG, bingoWeight) {
    ctx.clearRect(0, 0, canvas.width, canvas.height)

    const padding = 50
    const width = canvas.width - 2 * padding
    const height = canvas.height - 2 * padding

    // --- Scales ---
    const minWeight = BASIC_EMPTY_WEIGHT
    const maxWeight = MAX_WEIGHT + 100
    const minArm = 34
    const maxArm = 48

    const xScale = width / (maxArm - minArm)
    const yScale = height / (maxWeight - minWeight)

    function x(a) { return padding + (a - minArm) * xScale }
    function y(w) { return canvas.height - padding - (w - minWeight) * yScale }

    // --- Draw axes ---
    ctx.strokeStyle = "#000"
    ctx.lineWidth = 1

    // Y-axis
    ctx.beginPath()
    ctx.moveTo(padding, padding)
    ctx.lineTo(padding, canvas.height - padding)
    ctx.stroke()

    // X-axis
    ctx.beginPath()
    ctx.moveTo(padding, canvas.height - padding)
    ctx.lineTo(canvas.width - padding, canvas.height - padding)
    ctx.stroke()

    ctx.fillStyle = "#000"
    ctx.font = "12px sans-serif"
    ctx.textAlign = "center"
    ctx.fillText("CG Arm (in)", canvas.width / 2, canvas.height - 15)
    ctx.save()
    ctx.translate(15, canvas.height / 2)
    ctx.rotate(-Math.PI / 2)
    ctx.fillText("Weight (lb)", 0, 0)
    ctx.restore()

    // Ticks
    ctx.strokeStyle = "#999"
    ctx.fillStyle = "#000"
    ctx.lineWidth = 1
    ctx.font = "10px sans-serif"
    ctx.textAlign = "center"

    // X axis major
    for (let a = Math.ceil(minArm / 2) * 2; a <= maxArm; a += 2) {
        const px = x(a)
        ctx.beginPath()
        ctx.moveTo(px, canvas.height - padding)
        ctx.lineTo(px, canvas.height - padding + 6)
        ctx.stroke()
        ctx.fillText(a, px, canvas.height - padding + 18)
    }

    // X minor
    for (let a = Math.ceil(minArm); a <= maxArm; a++) {
        if (a % 2 === 0) continue
        const px = x(a)
        ctx.beginPath()
        ctx.moveTo(px, canvas.height - padding)
        ctx.lineTo(px, canvas.height - padding + 4)
        ctx.stroke()
    }

    // Y axis major
    ctx.textAlign = "right"
    for (let w = 1400; w <= 2400; w += 200) {
        const py = y(w)
        ctx.beginPath()
        ctx.moveTo(padding - 6, py)
        ctx.lineTo(padding, py)
        ctx.stroke()
        ctx.fillText(w, padding - 8, py + 4)
    }

    // Y minor
    for (let w = 1500; w < 2400; w += 100) {
        if (w % 200 === 0) continue
        const py = y(w)
        ctx.beginPath()
        ctx.moveTo(padding - 4, py)
        ctx.lineTo(padding, py)
        ctx.stroke()
    }

    // Normal category polygon
    ctx.beginPath()
    ctx.moveTo(x(ENVELOPE[0].fwd), y(ENVELOPE[0].w))
    ENVELOPE.forEach(p => ctx.lineTo(x(p.fwd), y(p.w)))
    for (let i = ENVELOPE.length - 1; i >= 0; i--) {
        ctx.lineTo(x(ENVELOPE[i].aft), y(ENVELOPE[i].w))
    }
    ctx.closePath()
    ctx.fillStyle = "#e0f0ff"
    ctx.fill()
    ctx.strokeStyle = "black"
    ctx.lineWidth = 2
    ctx.stroke()

    // Utility category polygon
    ctx.beginPath()
    ctx.moveTo(x(35.0), y(BASIC_EMPTY_WEIGHT))
    ctx.lineTo(x(35.0), y(1950))
    ctx.lineTo(x(35.5), y(2000))
    ctx.lineTo(x(41.0), y(2000))
    ctx.lineTo(x(41.0), y(BASIC_EMPTY_WEIGHT))
    ctx.closePath()
    ctx.fillStyle = "rgba(255, 219, 200, 0.67)"
    ctx.fill()

    // Category labels
    ctx.fillStyle = "#000"
    ctx.font = "bold 12px sans-serif"
    // ctx.fillText("Normal", x(44), y(1550))
    // ctx.fillText("Utility", x(38), y(1550))

    // plot CG
    const inEnvelope = ENVELOPE.every(p => cg >= p.fwd && cg <= p.aft)
    const underWeight = weight <= MAX_WEIGHT
    const withinCG = inEnvelope && underWeight

    ctx.beginPath()
    ctx.arc(x(cg), y(weight), 5, 0, Math.PI * 2)
    ctx.fillStyle = withinCG ? GREEN_TEXT : RED_TEXT
    ctx.fill()
    ctx.strokeStyle = "#000"
    ctx.fillText("Start", x(cg) + 35, y(weight) - 10)
    ctx.stroke()

    const bingoInEnvelope = ENVELOPE.every(p => bingoCG >= p.fwd && bingoCG <= p.aft)
    const bingoUnderWeight = bingoWeight <= MAX_WEIGHT
    const bingoWithinCG = bingoInEnvelope && bingoUnderWeight

    ctx.beginPath()
    ctx.arc(x(bingoCG), y(bingoWeight), 5, 0, Math.PI * 2)
    ctx.fillStyle = bingoWithinCG ? GREEN_TEXT : RED_TEXT
    ctx.fill()
    ctx.strokeStyle = "#000"
    ctx.fillText("Empty", x(bingoCG) - 10, y(bingoWeight) - 10)
    ctx.stroke()

    ctx.beginPath()
    ctx.moveTo(x(cg), y(weight))
    ctx.lineTo(x(bingoCG), y(bingoWeight))
    ctx.strokeStyle = "#555"
    ctx.setLineDash([2, 2])
    ctx.stroke()
    ctx.setLineDash([])
}

function writeNote(passengerCount, fuelGallons, totalWeight, enduranceHours) {
    souls = passengerCount == 1 ? `${passengerCount} soul` : `${passengerCount} souls`

    let note = `TOW ${totalWeight.toFixed(1)}lbs, ${souls}, ${enduranceHours.toFixed(1)}hrs endurance, ${fuelGallons.toFixed(1)}gal`
    document.getElementById("notes").innerText = note
}
