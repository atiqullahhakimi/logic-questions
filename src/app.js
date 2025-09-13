// src/app.js
import { compute } from './compute.js'
import { questions } from './questions.js'
import { isVisible } from './rules.js'
import { supabase } from './supabase.js'

console.log('app.js connected')

// ---------- Upload settings ----------
const BUCKET = 'intake-uploads'        // ← Bucket name exactly as in Supabase

// ---------- Local session token ----------
let sessionToken = localStorage.getItem('sessionToken')
if (!sessionToken) {
    sessionToken =
        (crypto?.randomUUID && crypto.randomUUID()) ||
        (Date.now() + '-' + Math.random())
    localStorage.setItem('sessionToken', sessionToken)
}

// ---------- State ----------
let data = JSON.parse(localStorage.getItem('intakeData') || '{}')
let qIndex = 0
let completed = false  // ← Only show checklist after completion

// ---------- DOM (wizard) ----------
const $newCase = document.getElementById('newCaseBtn')
const $label = document.getElementById('label')
const $inputSlot = document.getElementById('inputSlot')
const $back = document.getElementById('backBtn')
const $next = document.getElementById('nextBtn')
const $progressFill = document.getElementById('progressFill')
const $saveHint = document.getElementById('saveHint')
const $risk = document.getElementById('riskBox')
const $summary = document.getElementById('summaryBox')
const $forms = document.getElementById('formsBox')
const $check = document.getElementById('checklistBox')
const $sync = document.getElementById('syncBtn')

// ---------- DOM (upload) ----------
const $docType = document.getElementById('docType')       // <select>
const $fileInput = document.getElementById('fileInput')   // <input type="file">
const $uploadBtn = document.getElementById('uploadBtn')   // <button>
const $uploadHint = document.getElementById('uploadHint') // <div>
const $fileList = document.getElementById('fileList')     // <ul>

// ---------- Helpers ----------
function debounce(fn, delay = 700) {
    let t; return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), delay) }
}
const slug = (s = '') => s.replace(/[^\u0600-\u06FF\w.\-]+/g, '_')
const getDocType = () => ($docType?.value || 'photos').toString().trim() || 'photos'

// ---------- Cloud save for the session ----------
async function _saveRemoteBody() {
    try {
        const computed = compute(data)
        const { error } = await supabase
            .from('intake_sessions')
            .upsert({
                session_token: sessionToken,
                role: data.role || null,
                language: data.lang || 'en',
                data,
                computed,
                updated_at: new Date().toISOString()
            }, { onConflict: 'session_token' })

        if (error) {
            console.error('Supabase upsert error:', error)
            $saveHint && ($saveHint.textContent = 'Cloud save error')
        } else {
            $saveHint && ($saveHint.textContent = 'Saved (Supabase)')
            localStorage.setItem('intakeUpdated', String(Date.now()))
        }
    } catch (e) {
        console.error(e)
        $saveHint && ($saveHint.textContent = 'Cloud save error')
    }
}
const saveRemote = debounce(_saveRemoteBody, 700)
async function saveRemoteNow() { await _saveRemoteBody() }

// ---------- Ensure session row (once) ----------
async function ensureRow() {
    const { error } = await supabase
        .from('intake_sessions')
        .upsert({
            session_token: sessionToken,
            role: data.role || null,
            language: data.lang || 'en',
            data,
            computed: compute(data)
        }, { onConflict: 'session_token' })
    if (error) console.warn('ensureRow error', error)
}

// Only once per token
let ensuredOnce = false
async function ensureOnce() {
    if (ensuredOnce) return
    await ensureRow()
    ensuredOnce = true
}

// --- Create a new token and start a fresh session ---
function makeToken() {
    return (crypto?.randomUUID && crypto.randomUUID())
        || (Date.now() + '-' + Math.random().toString(16).slice(2))
}

async function startNewSession(resetData = true) {
    sessionToken = makeToken()
    localStorage.setItem('sessionToken', sessionToken)

    if (resetData) {
        data = {}
        localStorage.setItem('intakeData', JSON.stringify(data))
        qIndex = 0
    }

    // New session → no DB row until first change/upload
    ensuredOnce = false
    completed = false  // ← hide checklist again

    render()
    listFiles()
}

// ---------- Render wizard ----------
function render() {
    const renderable = questions.filter(q => isVisible(q, data))
    if (!renderable.length) return

    const total = renderable.length
    if (qIndex > total - 1) qIndex = total - 1
    const q = renderable[qIndex]

    $label.textContent = q.label
    $inputSlot.innerHTML = makeInput(q, getValue(q.key))

    const c = compute(data)

    // Risks
    if (c.risks?.length) {
        $risk.classList.remove('hidden')
        $risk.innerHTML = c.risks.map(r => `⚠️ <strong>${r.code}</strong> — ${r.msg}`).join('<br>')
    } else {
        $risk.classList.add('hidden'); $risk.innerHTML = ''
    }

    // Summary
    if (getValue('role')) {
        $summary.classList.remove('hidden')
        $summary.innerHTML = `
      <h3>Quick Summary</h3>
      <div class="row"><span>Visa Category</span><span class="val">${c.visa_category}</span></div>
      <div class="row"><span>Processing Track</span><span class="val">${c.processing_track}</span></div>
      <div class="row"><span>Immediate Relative</span><span class="val">${c.immediate_relative ? 'Yes' : 'No'}</span></div>
    `
    } else { $summary.classList.add('hidden'); $summary.innerHTML = '' }

    // Forms
    if ($forms) {
        if (c.forms?.length) {
            $forms.classList.remove('hidden')
            $forms.innerHTML = `<h3>Recommended Forms</h3><ul>${c.forms.map(f => `<li>${f}</li>`).join('')}</ul>`
        } else { $forms.classList.add('hidden'); $forms.innerHTML = '' }
    }

    // Checklist — only after clicking “Finish”
    if ($check) {
        if (completed && c.checklist?.length) {
            $check.classList.remove('hidden')
            $check.innerHTML = `<h3>Document Checklist</h3><ul>${c.checklist.map(it => `<li>${it}</li>`).join('')}</ul>`
        } else {
            $check.classList.add('hidden')
            $check.innerHTML = ''
        }
    }

    // Progress
    const pct = Math.round(((qIndex + 1) / Math.max(total, 1)) * 100)
    $progressFill.style.width = pct + '%'

    const isLast = qIndex === total - 1
    $back.disabled = (qIndex === 0)
    $next.textContent = (completed ? 'Completed' : (isLast ? 'Finish' : 'Next'))
    $next.disabled = !!q.required && !getValue(q.key)

    document.getElementById('inp')?.addEventListener('change', onChange)
}

async function onChange(e) {
    const renderable = questions.filter(q => isVisible(q, data))
    const q = renderable[qIndex]
    setValue(q.key, e.target.value)

    // Any change after completion hides the checklist again so user continues the flow
    completed = false

    $saveHint && ($saveHint.textContent = 'Saved (local)')

    await ensureOnce()   // ⬅️ creates the row only the first time
    render()
    saveRemote()
}

$back.onclick = () => { qIndex = Math.max(0, qIndex - 1); render() }

$next.onclick = async () => {
    const renderable = questions.filter(q => isVisible(q, data))
    const isLast = qIndex === renderable.length - 1

    if (!isLast) {
        qIndex++
        render()
        return
    }

    // Last step: save and show checklist
    await ensureOnce()
    await saveRemoteNow()

    completed = true
    render()

    // Smooth scroll to checklist
    setTimeout(() => {
        document.getElementById('checklistBox')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 0)
}

$sync?.addEventListener('click', async () => {
    $saveHint && ($saveHint.textContent = 'Syncing...')
    await ensureOnce()  // ensure row exists before manual sync
    await saveRemoteNow()
    $saveHint && ($saveHint.textContent = 'Synced')
})

$newCase?.addEventListener('click', async () => {
    await saveRemoteNow()           // save current
    await startNewSession(true)     // new token; hide checklist; no row until first change
})

// ---------- get/set ----------
function getValue(path) {
    return path.split('.').reduce((o, k) => o?.[k], data)
}
function setValue(path, val) {
    const keys = path.split('.')
    let o = data
    while (keys.length > 1) {
        const k = keys.shift()
        o[k] = o[k] || {}
        o = o[k]
    }
    o[keys[0]] = val
    localStorage.setItem('intakeData', JSON.stringify(data))
}

// ---------- Input factory ----------
function makeInput(q, v) {
    if (q.type === 'select') {
        return `
      <select id="inp" class="input">
        <option value="">Select...</option>
        ${q.options.map(opt => `<option value="${opt}" ${opt === v ? 'selected' : ''}>${opt}</option>`).join('')}
      </select>
    `
    }
    if (q.type === 'date') return `<input id="inp" class="input" type="date" value="${v || ''}" />`
    return `<input id="inp" class="input" value="${v || ''}" />`
}

/* =========================================================
 *                     Upload & list files
 * =======================================================*/
$uploadBtn?.addEventListener('click', onUpload)
$docType?.addEventListener('change', listFiles)
window.addEventListener('load', () => { render(); listFiles() }) // ← no ensureRow at start anymore

async function onUpload() {
    try {
        if (!$fileInput || !$fileInput.files || !$fileInput.files.length) {
            if ($uploadHint) $uploadHint.textContent = 'Please select a file.'
            return
        }

        // If no row exists for this session yet, create it once here
        await ensureOnce()

        const file = $fileInput.files[0]
        const docType = getDocType()
        const fn = `${Date.now()}_${slug(file.name)}`
        const storagePath = `${sessionToken}/${docType}/${fn}`

        if ($uploadHint) $uploadHint.textContent = 'Uploading...'

        // 1) Upload to bucket
        const { error: upErr } = await supabase
            .storage.from(BUCKET)
            .upload(storagePath, file, {
                upsert: true,
                cacheControl: '3600',
                contentType: file.type || undefined
            })

        if (upErr) {
            console.error('upload error:', upErr)
            if ($uploadHint) $uploadHint.textContent = 'Upload error: ' + (upErr.message || '')
            return
        }

        // 2) Insert DB record with storage_path
        const { error: insErr } = await supabase
            .from('intake_documents')
            .insert({
                session_token: sessionToken,
                document_type: docType,
                file_name: file.name,
                storage_path: storagePath,
                file_size: file.size || null,
                mime_type: file.type || null
            })

        if (insErr) {
            console.error('insert error:', insErr)
            if ($uploadHint) $uploadHint.textContent =
                'File uploaded but database insert failed: ' + (insErr.message || '')
        } else {
            if ($uploadHint) $uploadHint.textContent = 'File uploaded and recorded successfully.'
        }

        $fileInput.value = ''
        await listFiles()
    } catch (err) {
        console.error(err)
        if ($uploadHint) $uploadHint.textContent = 'Unexpected upload error'
    }
}

async function listFiles() {
    if (!$fileList) return
    $fileList.innerHTML = '<li>...</li>'

    const docType = getDocType()

    const { data: rows, error } = await supabase
        .from('intake_documents')
        .select('id, document_type, file_name, storage_path, uploaded_at')
        .eq('session_token', sessionToken)
        .eq('document_type', docType)          // Remove this line to show all types
        .order('uploaded_at', { ascending: false })
        .limit(100)

    if (error) {
        console.error('list error:', error)
        $fileList.innerHTML = `<li>Error loading file list: ${error.message || ''}</li>`
        return
    }

    if (!rows || rows.length === 0) {
        $fileList.innerHTML = '<li>No files uploaded.</li>'
        return
    }

    // Build public URL from storage_path
    $fileList.innerHTML = rows.map(r => {
        const { data: pub } = supabase.storage.from(BUCKET).getPublicUrl(r.storage_path)
        const url = pub?.publicUrl || '#'
        const name = `${r.document_type} — ${r.file_name}`
        return `<li><a href="${url}" target="_blank" rel="noopener">${name}</a></li>`
    }).join('')
}
