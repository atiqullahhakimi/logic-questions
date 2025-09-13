// src/questions.js
export const questions = [
  {
    id: 'role',
    key: 'role',
    type: 'select',
    label: 'What is your role in this case?',
    options: ['petitioner', 'beneficiary', 'both'],
    required: true
  },
  {
    id: 'pet.status',
    key: 'petitioner.status',
    type: 'select',
    label: 'Are you a U.S. citizen or a green card holder?',
    options: ['USC', 'LPR'],
    visible_if: "['petitioner','both'].includes(role)",
    required: true
  },
  {
    id: 'pet.relationship',
    key: 'petitioner.relationship',
    type: 'select',
    label: 'Which relationship are you sponsoring?',
    options: [
      'spouse', 'parent', 'child_u21_unmarried',
      'son_daughter_21plus_unmarried', 'son_daughter_married',
      'sibling', 'fiance'
    ],
    visible_if: "['petitioner','both'].includes(role)",
    required: true
  },
  {
    id: 'ben.location',
    key: 'beneficiary.location',
    type: 'select',
    label: 'Where is the family member currently located?',
    options: ['in_us', 'outside_us'],
    visible_if: "['beneficiary','both'].includes(role) || !!(petitioner && petitioner.relationship)",
    required: true
  },
  {
    id: 'ben.entry_manner',
    key: 'beneficiary.entry_manner',
    type: 'select',
    label: 'How did they enter the United States?',
    options: ['admission_visa', 'ESTA', 'parole', 'crewman', 'EWI'],
    visible_if: "beneficiary && beneficiary.location === 'in_us'",
    required: true
  },
  {
    id: 'ben.entry_date',
    key: 'beneficiary.last_entry_date',
    type: 'date',
    label: 'If in the U.S., what is the date of last entry?',
    visible_if: "beneficiary && beneficiary.location === 'in_us'"
  },
  {
    id: 'ben.i94_number',
    key: 'beneficiary.i94.number',
    type: 'text',
    label: 'I-94 Number',
    visible_if: "beneficiary && ['admission_visa','ESTA','crewman'].includes(beneficiary.entry_manner)"
  },
  {
    id: 'ben.i94_expiry',
    key: 'beneficiary.i94.expiry',
    type: 'date',
    label: 'I-94 admit-until date',
    visible_if: "beneficiary && ['admission_visa','ESTA','crewman'].includes(beneficiary.entry_manner)"
  }
]
