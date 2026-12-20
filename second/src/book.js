import { href, chapters } from './story.js'
const resume = document.querySelector('#resume')
const n = Number(location.hash.split('-')[1]) - 1
const source = document.referrer ? new URL(document.referrer) : null
const previous =
  source?.origin === location.origin ? chapters.findIndex((_, i) => href(i) === source.pathname) : -1
const link = chapters[n] ? n : previous
if (chapters[link] && location.pathname.includes('/logbook/')) resume.setAttribute('href', href(link))
// The original entry keeps the ending. A direct visit still has a normal link.
if (previous >= 0 && history.length > 1 && resume.pathname === href(previous))
  resume.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return
    e.preventDefault()
    history.back()
  })
