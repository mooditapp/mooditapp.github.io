// MOODIT – kielet (fi/en) ja teema (auto/vaalea/tumma). Ladataan ennen sivun piirtämistä.
(function () {
  var STR = {
    fi: {
      'setup.title': 'Melkein valmista',
      'setup.text': 'Täytä Supabase-projektisi osoite ja avain tiedostoon config.js. Ohjeet löytyvät README.md:stä.',
      'hero.title': 'Fiilikset samalle taululle.',
      'hero.lead': 'MOODIT on paikka, johon keräät kaiken, mikä inspiroi. Kuvia, videoita, värejä ja villejä ideoita – yksin tai kavereiden kanssa.',
      'login.email': 'Sähköposti',
      'login.emailPh': 'nimi@esimerkki.fi',
      'login.send': 'Lähetä kirjautumislinkki',
      'login.sentB': 'Katso sähköpostisi.',
      'login.sentT': 'Avaa viestin kirjautumislinkki tässä selaimessa. Viesti voi mennä roskapostiin.',
      'login.codeLabel': 'Jos viestissä on koodi, voit kirjoittaa sen tähän',
      'login.verify': 'Kirjaudu',
      'login.again': 'Vaihda sähköposti',
      'login.or': 'tai',
      'login.google': 'Jatka Googlella',
      'login.fine': 'Ei salasanoja. Kirjautumalla luot tilin, jos sinulla ei vielä ole sellaista.',
      'login.privacy': 'Tietosuojaseloste',
      'login.badCode': 'Koodi ei kelpaa tai on vanhentunut. Tarkista koodi tai lähetä uusi.',
      'top.boardName': 'Taulun nimi',
      'top.share': 'Jaa',
      'top.new': '+ Uusi taulu',
      'top.login': 'Kirjaudu',
      'top.profile': 'Profiili',
      'home.title': 'Taulusi',
      'home.loadErr': 'Tauluja ei saatu ladattua: ',
      'home.own': 'Oma taulu',
      'home.by': 'Tekijä: ',
      'home.public': ' · julkinen',
      'home.empty': 'Ei vielä tauluja. Tee ensimmäinen tai pyydä kaverilta kutsulinkki.',
      'untitled': 'Nimetön',
      'untitledBoard': 'Nimetön taulu',
      'new.title': 'Uusi taulu',
      'new.ph': 'Esim. Kesämökin sisustus',
      'new.create': 'Luo taulu',
      'tools.aria': 'Lisää tauluun',
      'tools.note': 'Lappu', 'tools.paste': 'Liitä', 'tools.image': 'Kuva', 'tools.color': 'Väri', 'tools.link': 'Linkki', 'tools.todo': 'Lista',
      'drop': 'Pudota kuvat ja videot tähän',
      'cancel': 'Peruuta', 'close': 'Sulje', 'ok': 'OK', 'add': 'Lisää', 'save': 'Tallenna',
      'err.generic': 'Jokin meni pieleen, yritä uudelleen.',
      'err.invite': 'Kutsulinkki ei ole enää voimassa.',
      'err.login': 'Kirjaudu ensin sisään.',
      'err.ownerInvite': 'Vain taulun omistaja voi vaihtaa kutsulinkin.',
      'err.ownerOnly': 'Vain taulun omistaja voi muuttaa tätä.',
      'err.wait': 'Voit pyytää uuden linkin {0} sekunnin päästä.',
      'err.rateLimit': 'Liian monta yritystä. Odota hetki ja yritä uudelleen.',
      'err.session': 'Kirjautuminen vanheni. Kirjaudu uudelleen.',
      'err.denied': 'Sinulla ei ole oikeutta tähän.',
      'err.network': 'Palvelimeen ei saatu yhteyttä. Tarkista nettiyhteys ja yritä uudelleen.',
      'err.tooBig': 'Tiedosto on liian iso.',
      'err.fileType': 'Tätä tiedostotyyppiä ei voi tallentaa.',
      'err.email': 'Tarkista sähköpostiosoite.',
      'err.signup': 'Uusien tilien luonti on tällä hetkellä pois päältä.',
      'meta.desc': 'MOODIT – yhteiset moodboardit kavereiden kanssa. Kerää kuvia, videoita, värejä ja lappuja samalle taululle.',
      'profile.title': 'Profiili',
      'profile.text': 'Nimi näkyy kavereille korttien ja taulujen tekijänä.',
      'profile.logout': 'Kirjaudu ulos',
      'profile.saved': 'Nimi tallennettu ✓',
      'board.loginToView': 'Kirjaudu sisään nähdäksesi tämän taulun.',
      'board.notFound': 'Taulua ei löytynyt tai sinulla ei ole siihen pääsyä.',
      'board.loadErr': 'Taulun sisältöä ei saatu ladattua: ',
      'board.deleted': 'Taulu poistettiin.',
      'board.publicView': 'Katselet julkista taulua. Kirjaudu sisään tehdäksesi omia tauluja.',
      'board.viewOnly': 'Voit katsella tätä taulua. Pyydä tekijältä kutsulinkki, niin voit lisätä juttuja.',
      'board.emptyEdit': 'Tyhjä taulu. Pudota tänne ensimmäinen fiilis – tai lisää lappu, kuva tai väri alhaalta.',
      'board.emptyView': 'Taululla ei ole vielä mitään.',
      'share.title': 'Jaa “{0}”',
      'share.invite': 'Kutsu muokkaamaan',
      'share.inviteText': 'Kuka tahansa tällä linkillä voi liittyä tauluun ja lisätä siihen juttuja.',
      'share.copy': 'Kopioi kutsulinkki',
      'share.copied': 'Linkki kopioitu ✓',
      'share.copyManual': 'Kopioi linkki kentästä.',
      'share.reset': 'Vaihda linkki',
      'share.resetDone': 'Vanha linkki ei enää toimi.',
      'share.public': 'Julkinen katselu',
      'share.publicText': 'Kuka tahansa linkin saanut voi katsella (ei muokata)',
      'share.members': 'Mukana',
      'share.owner': ' (omistaja)',
      'share.remove': 'Poista',
      'share.deleteBoard': 'Poista taulu',
      'share.leave': 'Poistu taulusta',
      'share.left': 'Poistuit taulusta.',
      'del.title': 'Poistetaanko “{0}”?',
      'del.text': 'Taulu ja sen kaikki jutut poistuvat kaikilta. Tätä ei voi perua.',
      'del.ok': 'Poista',
      'save.err': 'Tallennus ei onnistunut: ',
      'add.err': 'Lisäys ei onnistunut: ',
      'item.color': 'Vaihda väri', 'item.front': 'Tuo eteen', 'item.delete': 'Poista',
      'item.cover': 'Aseta kansikuvaksi', 'item.uncover': 'Poista kansikuva', 'cover.set': 'Kansikuva asetettu', 'cover.removed': 'Kansikuva poistettu',
      'item.addedBy': 'Lisännyt {0}', 'you': 'sinä', 'someone': 'joku',
      'item.capPh': 'Tuplaklikkaa lisätäksesi kuvatekstin',
      'item.image': 'Kuva', 'item.sound': 'Ääni', 'item.mute': 'Mykistä', 'item.soundAria': 'Ääni päälle tai pois',
      'item.source': 'Lähde: ', 'item.watch': 'Katso video: ',
      'item.list': 'Lista', 'item.addRow': '+ Lisää kohta', 'item.addRowAria': 'Lisää kohta', 'item.resize': 'Muuta kokoa',
      'note.default': 'Tuplaklikkaa kirjoittaaksesi',
      'file.readErr': 'Kuvaa ei voitu lukea',
      'file.viewOnly': 'Voit vain katsella tätä taulua.',
      'file.videoBig': 'Video on liian iso (yli 50 Mt).',
      'file.loadingVideo': 'Ladataan videota…',
      'file.loadingImage': 'Ladataan kuvaa…',
      'file.err': 'Tiedostoa ei saatu tallennettua: ',
      'color.title': 'Lisää väri', 'color.name': 'Nimi (valinnainen)',
      'link.title': 'Lisää linkki', 'link.titlePh': 'Otsikko (valinnainen)',
      'paste.title': 'Tallenna kuva netistä',
      'paste.box': 'Liitä kuva tähän',
      'paste.noImage': 'Leikepöydällä ei ole kuvaa. Kopioi kuva ensin.',
      'paste.h1': 'Helpoin tapa', 'paste.p1': 'Asenna MOODIT-selainlaajennus: kuvien ja videoiden päälle tulee Tallenna-nappi.',
      'paste.h2': 'Tietokoneella', 'paste.p2': 'Klikkaa kuvaa hiiren oikealla → ”Kopioi kuva” ja paina taululla Ctrl+V (⌘V).',
      'paste.h3': 'Puhelimella', 'paste.p3': 'Paina kuvaa pitkään → ”Kopioi”, sitten alla olevaa laatikkoa pitkään → ”Liitä”.',
      'join.login': 'Kirjaudu sisään liittyäksesi tauluun.',
      'join.done': 'Liityit tauluun ✓',
      'theme.auto': 'Teema: automaattinen', 'theme.light': 'Teema: vaalea', 'theme.dark': 'Teema: tumma',
      'lang.switch': 'In English'
    },
    en: {
      'setup.title': 'Almost there',
      'setup.text': 'Add your Supabase project URL and key to config.js. See README.md for instructions.',
      'hero.title': 'All your vibes on one board.',
      'hero.lead': 'MOODIT is the place to collect everything that inspires you. Images, videos, colors and wild ideas – on your own or with friends.',
      'login.email': 'Email',
      'login.emailPh': 'name@example.com',
      'login.send': 'Send sign-in link',
      'login.sentB': 'Check your email.',
      'login.sentT': 'Open the sign-in link in this browser. It may land in your spam folder.',
      'login.codeLabel': 'If the email has a code, you can enter it here',
      'login.verify': 'Sign in',
      'login.again': 'Use another email',
      'login.or': 'or',
      'login.google': 'Continue with Google',
      'login.fine': 'No passwords. Signing in creates an account if you don’t have one yet.',
      'login.privacy': 'Privacy policy',
      'login.badCode': 'The code is invalid or expired. Check it or request a new one.',
      'top.boardName': 'Board name',
      'top.share': 'Share',
      'top.new': '+ New board',
      'top.login': 'Sign in',
      'top.profile': 'Profile',
      'home.title': 'Your boards',
      'home.loadErr': 'Could not load boards: ',
      'home.own': 'Your board',
      'home.by': 'By ',
      'home.public': ' · public',
      'home.empty': 'No boards yet. Create one or ask a friend for an invite link.',
      'untitled': 'Untitled',
      'untitledBoard': 'Untitled board',
      'new.title': 'New board',
      'new.ph': 'E.g. Summer cabin interior',
      'new.create': 'Create board',
      'tools.aria': 'Add to board',
      'tools.note': 'Note', 'tools.paste': 'Paste', 'tools.image': 'Image', 'tools.color': 'Color', 'tools.link': 'Link', 'tools.todo': 'List',
      'drop': 'Drop images and videos here',
      'cancel': 'Cancel', 'close': 'Close', 'ok': 'OK', 'add': 'Add', 'save': 'Save',
      'err.generic': 'Something went wrong, please try again.',
      'err.invite': 'This invite link is no longer valid.',
      'err.login': 'Please sign in first.',
      'err.ownerInvite': 'Only the board owner can reset the invite link.',
      'err.ownerOnly': 'Only the board owner can change this.',
      'err.wait': 'You can request a new link in {0} seconds.',
      'err.rateLimit': 'Too many attempts. Wait a moment and try again.',
      'err.session': 'Your session expired. Please sign in again.',
      'err.denied': 'You don’t have permission to do that.',
      'err.network': 'Could not reach the server. Check your connection and try again.',
      'err.tooBig': 'The file is too large.',
      'err.fileType': 'This file type can’t be saved.',
      'err.email': 'Check the email address.',
      'err.signup': 'Creating new accounts is turned off right now.',
      'meta.desc': 'MOODIT – shared moodboards with friends. Collect images, videos, colors and notes on one board.',
      'profile.title': 'Profile',
      'profile.text': 'Your name is shown to friends on the cards and boards you add.',
      'profile.logout': 'Sign out',
      'profile.saved': 'Name saved ✓',
      'board.loginToView': 'Sign in to see this board.',
      'board.notFound': 'Board not found, or you don’t have access to it.',
      'board.loadErr': 'Could not load the board: ',
      'board.deleted': 'The board was deleted.',
      'board.publicView': 'You’re viewing a public board. Sign in to make your own.',
      'board.viewOnly': 'You can view this board. Ask the owner for an invite link to add things.',
      'board.emptyEdit': 'Empty board. Drop your first vibe here – or add a note, image or color below.',
      'board.emptyView': 'Nothing on this board yet.',
      'share.title': 'Share “{0}”',
      'share.invite': 'Invite to edit',
      'share.inviteText': 'Anyone with this link can join the board and add things to it.',
      'share.copy': 'Copy invite link',
      'share.copied': 'Link copied ✓',
      'share.copyManual': 'Copy the link from the field.',
      'share.reset': 'Reset link',
      'share.resetDone': 'The old link no longer works.',
      'share.public': 'Public viewing',
      'share.publicText': 'Anyone with the link can view (not edit)',
      'share.members': 'Members',
      'share.owner': ' (owner)',
      'share.remove': 'Remove',
      'share.deleteBoard': 'Delete board',
      'share.leave': 'Leave board',
      'share.left': 'You left the board.',
      'del.title': 'Delete “{0}”?',
      'del.text': 'The board and everything on it will be deleted for everyone. This can’t be undone.',
      'del.ok': 'Delete',
      'save.err': 'Saving failed: ',
      'add.err': 'Adding failed: ',
      'item.color': 'Change color', 'item.front': 'Bring to front', 'item.delete': 'Delete',
      'item.cover': 'Set as cover', 'item.uncover': 'Remove cover', 'cover.set': 'Cover set', 'cover.removed': 'Cover removed',
      'item.addedBy': 'Added by {0}', 'you': 'you', 'someone': 'someone',
      'item.capPh': 'Double-click to add a caption',
      'item.image': 'Image', 'item.sound': 'Sound', 'item.mute': 'Mute', 'item.soundAria': 'Toggle sound',
      'item.source': 'Source: ', 'item.watch': 'Watch video: ',
      'item.list': 'List', 'item.addRow': '+ Add item', 'item.addRowAria': 'Add item', 'item.resize': 'Resize',
      'note.default': 'Double-click to write',
      'file.readErr': 'Could not read the image',
      'file.viewOnly': 'You can only view this board.',
      'file.videoBig': 'The video is too large (over 50 MB).',
      'file.loadingVideo': 'Uploading video…',
      'file.loadingImage': 'Uploading image…',
      'file.err': 'Could not save the file: ',
      'color.title': 'Add color', 'color.name': 'Name (optional)',
      'link.title': 'Add link', 'link.titlePh': 'Title (optional)',
      'paste.title': 'Save an image from the web',
      'paste.box': 'Paste an image here',
      'paste.noImage': 'There’s no image on the clipboard. Copy an image first.',
      'paste.h1': 'Easiest way', 'paste.p1': 'Install the MOODIT browser extension: a Save button appears on images and videos.',
      'paste.h2': 'On a computer', 'paste.p2': 'Right-click an image → “Copy image”, then press Ctrl+V (⌘V) on the board.',
      'paste.h3': 'On a phone', 'paste.p3': 'Long-press an image → “Copy”, then long-press the box below → “Paste”.',
      'join.login': 'Sign in to join the board.',
      'join.done': 'You joined the board ✓',
      'theme.auto': 'Theme: automatic', 'theme.light': 'Theme: light', 'theme.dark': 'Theme: dark',
      'lang.switch': 'Suomeksi'
    }
  };
  var store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };
  var saved = store.get('moodit-lang');
  var LANG = saved === 'fi' || saved === 'en' ? saved : /^fi\b/i.test(navigator.language || '') ? 'fi' : 'en';
  function t(k) {
    var s = (STR[LANG] && STR[LANG][k]) || STR.fi[k] || k;
    for (var i = 1; i < arguments.length; i++) s = s.split('{' + (i - 1) + '}').join(String(arguments[i]));
    return s;
  }
  document.documentElement.lang = LANG;

  var THEMES = ['auto', 'dark', 'light'];
  var theme = store.get('moodit-theme');
  if (THEMES.indexOf(theme) < 0) theme = 'auto';
  function applyTheme() {
    if (theme === 'auto') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.setAttribute('data-theme', theme);
    var b = document.getElementById('theme-btn');
    if (b) { b.setAttribute('aria-label', t('theme.' + theme)); b.title = t('theme.' + theme); b.dataset.mode = theme; }
  }
  applyTheme();

  function applyStatic(root) {
    (root || document).querySelectorAll('[data-i18n]').forEach(function (e) { e.textContent = t(e.getAttribute('data-i18n')); });
    (root || document).querySelectorAll('[data-i18n-ph]').forEach(function (e) { e.setAttribute('placeholder', t(e.getAttribute('data-i18n-ph'))); });
    (root || document).querySelectorAll('[data-i18n-aria]').forEach(function (e) { e.setAttribute('aria-label', t(e.getAttribute('data-i18n-aria'))); });
  }
  document.addEventListener('DOMContentLoaded', function () {
    applyStatic();
    var md = document.querySelector('meta[name=description]');
    if (md) md.setAttribute('content', t('meta.desc'));
    applyTheme();
    var tb = document.getElementById('theme-btn');
    if (tb) tb.addEventListener('click', function () {
      theme = THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length];
      store.set('moodit-theme', theme);
      applyTheme();
    });
    var lb = document.getElementById('lang-btn');
    if (lb) {
      lb.textContent = LANG === 'fi' ? 'EN' : 'FI';
      lb.setAttribute('aria-label', t('lang.switch'));
      lb.title = t('lang.switch');
      lb.addEventListener('click', function () { store.set('moodit-lang', LANG === 'fi' ? 'en' : 'fi'); location.reload(); });
    }
  });
  window.MOODIT_I18N = { t: t, lang: LANG, applyStatic: applyStatic };
})();
