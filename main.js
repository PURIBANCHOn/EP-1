const ITEMS_KEY = 'equipment-items'
const LOGS_KEY = 'equipment-logs'

// ---------- โหลด / บันทึกข้อมูล ----------

// ถ้าเคยบันทึกใน localStorage ให้ใช้ของเดิม ถ้าไม่เคยให้โหลดจาก public/data.json
async function loadItems() {
  const saved = localStorage.getItem(ITEMS_KEY)
  if (saved) return JSON.parse(saved)

  const response = await fetch('/data.json')
  return await response.json()
}

function loadLogs() {
  return JSON.parse(localStorage.getItem(LOGS_KEY) || '[]')
}

function save() {
  localStorage.setItem(ITEMS_KEY, JSON.stringify(items))
  localStorage.setItem(LOGS_KEY, JSON.stringify(logs))
}

let items = await loadItems() // { id, code, name, borrower }  borrower ว่าง = ว่าง
let logs = loadLogs() // { time, itemName, action, borrower }

// ---------- ฟังก์ชันหลัก ----------

function addLog(item, action, borrower, dueTime = '', note = '') {
  logs.unshift({
    time: new Date().toLocaleString('th-TH'),
    itemName: item.code ? `${item.code} - ${item.name}` : item.name,
    action,
    borrower,
    dueTime,
    note,
  })
}

function isBorrowed(item) {
  return Boolean(item.borrower) || item.available === false
}

// ยืม: แจ้งกำหนดคืน 3 วันหลังจากยืม แล้วถามชื่อผู้ยืมและหมายเหตุ
function borrow(id) {
  const dueDate = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000)
  const dueTime = dueDate.toLocaleString('th-TH')
  const name = prompt(`ชื่อผู้ยืม (กำหนดคืนภายในวันที่ ${dueTime}):`)
  if (!name || !name.trim()) return

  const note = prompt('หมายเหตุ (ถ้าไม่มีให้เว้นว่าง):')
  if (note === null) return

  const item = items.find((i) => i.id === id)
  item.borrower = name.trim()
  if ('available' in item) item.available = false
  item.dueTime = dueTime
  item.note = note.trim()
  addLog(item, 'ยืม', item.borrower, item.dueTime, item.note)
  save()
  render()
}

// คืน: ล้างชื่อผู้ยืม สถานะกลับเป็นว่าง
function giveBack(id) {
  const item = items.find((i) => i.id === id)
  const note = prompt('หมายเหตุการคืน (ต้องระบุสภาพอุปกรณ์):')
  if (note === null) return
  if (!note.trim()) {
    alert('กรุณาระบุหมายเหตุการคืน')
    return
  }

  addLog(item, 'คืน', item.borrower, item.dueTime, note.trim())
  item.borrower = ''
  if ('available' in item) item.available = true
  delete item.dueTime
  delete item.note
  save()
  render()
}

// เพิ่มอุปกรณ์ใหม่ (ห้ามรหัสซ้ำ)
function addItem(code, name) {
  code = code.trim()
  name = name.trim()
  if (!code || !name) return

  if (items.some((i) => i.code === code)) {
    alert('รหัสนี้มีอยู่แล้ว')
    return
  }

  const newId = items.length ? Math.max(...items.map((i) => i.id)) + 1 : 1
  items.push({ id: newId, code, name, borrower: '' })
  save()
  render()
}

// ---------- แสดงผล ----------

function makeCell(text) {
  const td = document.createElement('td')
  td.textContent = text
  return td
}

function render() {
  const keyword = document.querySelector('#search')?.value.trim().toLowerCase() || ''

  // รายการอุปกรณ์ (กรองตามคำค้นหา)
  const list = document.querySelector('#equipment-list')
  list.innerHTML = ''

  const shown = items.filter((i) => i.name.toLowerCase().includes(keyword))

  for (const item of shown) {
    const li = document.createElement('li')
    const borrowed = isBorrowed(item)
    const status = borrowed ? `ถูกยืม${item.borrower ? ` (โดย ${item.borrower})` : ''}` : 'ว่าง'
    li.textContent = `${item.code ? `${item.code} ` : ''}${item.name} - ${status} `

    const btn = document.createElement('button')
    if (borrowed) {
      btn.textContent = 'คืน'
      btn.addEventListener('click', () => giveBack(item.id))
    } else {
      btn.textContent = 'ยืม'
      btn.addEventListener('click', () => borrow(item.id))
    }
    li.appendChild(btn)
    list.appendChild(li)
  }

  // สรุปจำนวน
  const borrowedCount = items.filter(isBorrowed).length
  document.querySelector('#summary').textContent =
    `ทั้งหมด ${items.length} ชิ้น | ว่าง ${items.length - borrowedCount} | ถูกยืม ${borrowedCount}`

  // ตารางประวัติ
  const logList = document.querySelector('#log-list')
  if (!logList) return
  logList.innerHTML = ''
  for (const log of logs) {
    const tr = document.createElement('tr')
    tr.appendChild(makeCell(log.time))
    tr.appendChild(makeCell((log.itemName || '').replace(/^undefined\s*-\s*/, '')))
    tr.appendChild(makeCell(log.action))
    tr.appendChild(makeCell(log.borrower))
    tr.appendChild(makeCell(log.dueTime || '-'))
    tr.appendChild(makeCell(log.note || '-'))
    logList.appendChild(tr)
  }
}

// ---------- ผูกปุ่มกับฟังก์ชัน ----------

document.querySelector('#search')?.addEventListener('input', render)

document.querySelector('#add-form')?.addEventListener('submit', (e) => {
  e.preventDefault() // กันหน้าเว็บรีโหลดตอนกดส่งฟอร์ม
  const codeInput = document.querySelector('#new-code')
  const nameInput = document.querySelector('#new-name')
  addItem(codeInput.value, nameInput.value)
  codeInput.value = ''
  nameInput.value = ''
})

// รีเซ็ต: ลบข้อมูลที่บันทึกไว้ แล้วโหลดหน้าใหม่ (จะกลับไปใช้ data.json)
document.querySelector('#reset')?.addEventListener('click', () => {
  if (!confirm('ล้างข้อมูลทั้งหมดและเริ่มใหม่?')) return
  localStorage.removeItem(ITEMS_KEY)
  localStorage.removeItem(LOGS_KEY)
  location.reload()
})

render()