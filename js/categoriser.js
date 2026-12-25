// A small browser version of SmartSave's weighted-keyword categoriser.
// Each keyword has a weight; the category with the highest total wins.
(() => {
  const RULES = {
    Food: { 'nasi lemak': 3, 'nasi': 2, 'roti': 2, 'mee': 2, 'mamak': 3, 'teh': 2, 'kopi': 2, 'coffee': 2, 'lunch': 3, 'dinner': 3, 'breakfast': 3, 'supper': 3, 'burger': 3, 'pizza': 3, 'mcd': 3, 'kfc': 3, 'grabfood': 5, 'foodpanda': 5, 'cafe': 3, 'boba': 3, 'ayam': 2, 'satay': 3, 'laksa': 3, 'makan': 3, 'food': 3, 'snack': 2, 'tealive': 3, 'zus': 3 },
    Transport: { 'grab': 3, 'petrol': 4, 'minyak': 2, 'petronas': 3, 'shell': 3, 'toll': 4, 'tol': 3, 'parking': 4, 'bus': 3, 'lrt': 4, 'mrt': 4, 'train': 3, 'ktm': 3, 'taxi': 3, 'flight': 3 },
    Groceries: { 'groceries': 4, 'grocery': 4, 'lotus': 3, 'mydin': 3, 'aeon': 2, 'speedmart': 4, '99': 1, 'milk': 2, 'eggs': 2, 'rice': 2, 'vegetables': 3 },
    Bills: { 'bill': 3, 'rent': 4, 'sewa': 4, 'wifi': 3, 'internet': 3, 'maxis': 3, 'celcom': 3, 'digi': 3, 'topup': 3, 'electricity': 4, 'tnb': 4, 'water': 2 },
    Shopping: { 'shopee': 4, 'lazada': 4, 'shirt': 3, 'shoes': 3, 'uniqlo': 4, 'clothes': 3, 'mr diy': 4, 'keyboard': 3, 'gift': 2 },
    Education: { 'book': 2, 'books': 3, 'tuition': 4, 'course': 3, 'printing': 3, 'print': 3, 'stationery': 3, 'yuran': 4, 'fees': 3, 'exam': 3 },
    Entertainment: { 'movie': 3, 'gsc': 4, 'tgv': 4, 'netflix': 4, 'spotify': 4, 'game': 3, 'steam': 3, 'concert': 4, 'bowling': 3, 'snooker': 4, 'karaoke': 4 },
    Health: { 'clinic': 4, 'klinik': 4, 'pharmacy': 4, 'watsons': 3, 'guardian': 3, 'medicine': 4, 'ubat': 4, 'dentist': 4, 'gym': 3 }
  };

  const escape = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  function readAmount(text) {
    const tagged = text.match(/rm\s*(\d+(?:\.\d{1,2})?)(?!\d)/i) || text.match(/(\d+(?:\.\d{1,2})?)\s*(?:rm|ringgit)\b/i);
    if (tagged) return { value: parseFloat(tagged[1]), raw: tagged[0] };
    const numbers = text.match(/\d+(?:\.\d{1,2})?/g);
    if (!numbers) return null;
    const raw = numbers[numbers.length - 1];
    return { value: parseFloat(raw), raw };
  }

  function categorise(text) {
    let best = { name: 'Other', score: 0, hits: [] };
    for (const [name, words] of Object.entries(RULES)) {
      let score = 0;
      const hits = [];
      for (const [word, weight] of Object.entries(words)) {
        if (new RegExp(`(^|[^a-z0-9])${escape(word)}($|[^a-z0-9])`, 'i').test(text)) {
          score += weight;
          hits.push(word);
        }
      }
      if (score > best.score) best = { name, score, hits };
    }
    // "nasi" adds nothing once "nasi lemak" has matched
    best.hits = best.hits.filter(h => !best.hits.some(o => o !== h && o.includes(h)));
    return best;
  }

  const form = document.getElementById('chatform');
  const input = document.getElementById('expense');
  const log = document.getElementById('chatlog');

  function add(cls, build) {
    const li = document.createElement('li');
    li.className = cls;
    build(li);
    log.append(li);
    while (log.children.length > 6) log.firstElementChild.remove();
  }

  form.addEventListener('submit', e => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) { input.focus(); return; }
    add('me', li => { li.textContent = text; });
    const amount = readAmount(text);
    if (!amount || !(amount.value > 0)) {
      add('bot', li => { li.textContent = 'I need an amount above zero. Try “lunch rm9”.'; });
    } else {
      const found = categorise(text.replace(amount.raw, ' '));
      add('bot', li => {
        const b = document.createElement('b');
        b.textContent = `RM ${amount.value.toFixed(2)}`;
        const why = document.createElement('span');
        why.textContent = found.hits.length
          ? `Matched ${found.hits.map(h => `“${h}”`).join(', ')}`
          : 'No keyword matched, so it goes to Other';
        li.append(b, `, ${found.name}`, why);
      });
    }
    input.value = '';
    input.focus();
  });
})();
