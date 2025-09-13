// src/compute.js
export function compute(data) {
    const pet = data.petitioner || {}
    const ben = data.beneficiary || {}

    // 1) Immediate Relative?
    const immediate_relative =
        pet.status === 'USC' &&
        ['spouse', 'parent', 'child_u21_unmarried'].includes(pet.relationship || '')

    // 2) Admission/Parole?
    const admission_ok = ['admission_visa', 'ESTA', 'parole'].includes(ben.entry_manner || '')

    // 3) 245(i) — not handled in PoC
    const _245i = false

    // 4) Visa category
    const visa_category = (() => {
        const rel = pet.relationship
        const status = pet.status

        if (status === 'USC') {
            switch (rel) {
                case 'spouse': return 'IR-1/CR-1'
                case 'parent': return 'IR-5'
                case 'child_u21_unmarried': return 'IR-2'
                case 'son_daughter_21plus_unmarried': return 'F1'
                case 'son_daughter_married': return 'F3'
                case 'sibling': return 'F4'
                case 'fiance': return 'K-1'
                default: return 'Unknown'
            }
        }

        if (status === 'LPR') {
            if (['spouse', 'child_u21_unmarried'].includes(rel)) return 'F2A'
            if (rel === 'son_daughter_21plus_unmarried') return 'F2B'
            // parent / sibling / fiance / son_daughter_married are not permitted for LPR
            return 'Not eligible'
        }

        return 'Unknown'
    })()

    // 5) Is AOS possible?
    const aos_path_candidate = (admission_ok && immediate_relative) || _245i

    // 6) Processing track
    const processing_track =
        (visa_category === 'Not eligible') ? 'N/A'
            : (pet.relationship === 'fiance') ? 'K1'
                : (aos_path_candidate ? 'AOS' : 'Consular')

    // 7) Risks
    const risks = []

    if (visa_category === 'Not eligible') {
        risks.push({
            code: 'relationship_not_permitted',
            severity: 'high',
            msg: 'This status/relationship combination is not eligible to file I-130 (LPR cannot petition for parent/sibling/fiancé/married child).'
        })
    }
    if (ben.entry_manner === 'EWI' && !_245i) {
        risks.push({
            code: 'EWI_no_245i',
            severity: 'high',
            msg: 'Entry without inspection; likely consular processing with potential I-601A review.'
        })
    }
    if (ben.entry_manner === 'crewman') {
        risks.push({
            code: 'crewman_bar',
            severity: 'high',
            msg: 'Entry as crewman can bar adjustment of status (AOS).'
        })
    }

    // 8) Forms
    const forms = (() => {
        if (visa_category === 'Not eligible' || visa_category === 'Unknown') return []
        if (processing_track === 'K1') {
            return ['I-129F', 'Medical exam', 'AOS after marriage: I-485, I-765, I-131']
        }
        if (processing_track === 'AOS' &&
            ['IR-1/CR-1', 'IR-2', 'IR-5', 'F2A'].includes(visa_category)) {
            return ['I-130', 'I-485', 'I-864', 'I-693', 'I-765 (optional)', 'I-131 (optional)']
        }
        if (processing_track === 'Consular') {
            return ['I-130', 'DS-260', 'I-864', 'Medical exam']
        }
        return []
    })()

    // 9) Document checklist
    const checklist = (() => {
        const items = []
        // Identity
        items.push('Passport', 'Birth certificate', 'Two passport-style photos')

        // Relationship
        if (pet.relationship === 'spouse') {
            items.push('Marriage certificate', 'Joint evidence (bank/lease/taxes/photos)')
        }
        if (pet.relationship === 'sibling') {
            items.push('Proof of shared parent (birth certificate/DNA if needed)')
        }

        // Track-specific
        if (processing_track === 'AOS') {
            items.push('I-693 (sealed envelope)') // medical
        }
        if (processing_track === 'Consular') {
            items.push('Police certificate(s) if required', 'Military records (if any)', 'Prior marriage/divorce documents')
        }

        // Financial (I-864)
        if (forms.includes('I-864')) {
            items.push('Tax transcripts (last 3 years)', 'W-2/1099', 'Recent pay stubs', 'Employment letter', 'U.S. domicile evidence')
        }

        return items
    })()

    return {
        immediate_relative,
        admission_ok,
        aos_path_candidate,
        visa_category,
        processing_track,
        risks,
        forms,
        checklist
    }
}
