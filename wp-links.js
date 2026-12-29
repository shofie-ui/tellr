// White paper PDF buttons.
// On the live website (Vercel) this file does nothing: the buttons are plain links that open whitepaper.pdf.
// Inside the Claude artifact preview of this site a link to a PDF cannot open, so there the same
// buttons save the PDF to the viewer's device instead, or stay hidden where saving is not possible.
{
  const links = [...document.querySelectorAll('a[href$=".pdf"]')];
  const preview = window.claude && typeof window.claude.use === 'function';
  if (links.length && preview) {
    for (const a of links) a.hidden = true;
    window.claude.use('downloads').then(dl => {
      if (!dl) return;
      const hideAll = () => { for (const a of links) a.hidden = true; };
      for (const a of links) {
        a.hidden = false;
        a.removeAttribute('target');
        for (const n of a.childNodes) {
          if (n.nodeType === 3) n.textContent = n.textContent.replace('Open', 'Download');
        }
        a.addEventListener('click', async e => {
          e.preventDefault();
          try {
            const blob = await (await fetch(a.getAttribute('href'))).blob();
            await dl.save({ filename: 'Tellr-White-Paper.pdf', data: blob });
          } catch (err) {
            const code = err && err.code;
            if (code !== 'declined' && code !== 'rate_limited') hideAll();
          }
        });
      }
    }, () => {});
  }
}
