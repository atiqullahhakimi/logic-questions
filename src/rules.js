// src/rules.js

// Evaluator for `visible_if` using with(data)
// Examples: "['petitioner','both'].includes(role)" or "beneficiary && beneficiary.location === 'in_us'"
export function isVisible(question, data) {
    if (!question.visible_if) return true
    try {
        const expr = transform(question.visible_if)
        const fn = new Function('data', `
      const safe = (x)=>x===undefined?null:x;
      with (data) { return ( ${expr} ); }
    `)
        return !!fn(safeData(data))
    } catch (e) {
        console.warn('visible_if error:', e, question.visible_if)
        return true // On error, do not hide the question
    }
}

// Simple transform for the pattern "X in [a,b]" → "[a,b].includes(X)" (if used later)
function transform(s) {
    return s.replace(/([a-zA-Z0-9_.]+)\s+in\s+(\[[^\]]*\])/g, (_, left, arr) => {
        return `(${arr}).includes(${left})`
    })
}

function safeData(obj) {
    return new Proxy(obj || {}, {
        get(t, p) {
            const v = t[p]
            if (v === undefined) return null
            if (v && typeof v === 'object') return safeData(v)
            return v
        }
    })
}
