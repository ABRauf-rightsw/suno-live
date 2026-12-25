const body = document.body
const mobile = matchMedia('(max-width: 900px)')
function toggleMenu() {
    body.classList.toggle(mobile.matches ? 'open' : 'collapsed')
}
document.querySelectorAll('[data-menu]').forEach(b => b.onclick = toggleMenu)
document.addEventListener('keydown', event => {
    if (event.key === 'Escape') body.classList.remove('open')
    if (event.key === '/' && !event.target.matches('input,textarea,select') && document.querySelector('.search input')) {
        event.preventDefault()
        document.querySelector('.search input').focus()
    }
})
document.querySelectorAll('[data-open]').forEach(button => button.onclick = () => document.getElementById(button.dataset.open).showModal())
document.querySelectorAll('[data-close]').forEach(button => button.onclick = () => button.closest('dialog').close())
const reveal = document.querySelector('#reveal')
if (reveal) reveal.onclick = () => {
    const field = document.querySelector('#password')
    const show = field.type === 'password'
    field.type = show ? 'text' : 'password'
    reveal.setAttribute('aria-label', show ? 'Hide password' : 'Show password')
    reveal.querySelector('use').setAttribute('href','/panel/icons.svg#' + (show ? 'eye-off' : 'eye'))
}
document.querySelector('aside [aria-current]')?.scrollIntoView({block:'nearest'})

document.querySelectorAll('.scroll table').forEach(table => {
    const headings = [...table.querySelectorAll('th')].map(cell => cell.textContent.trim())
    table.querySelectorAll('tbody tr').forEach(row => {
        Array.from(row.cells).forEach((cell,i) => {
            if (cell.colSpan === 1) cell.dataset.heading = headings[i]
        })
    })
    table.classList.add('responsive')
})
