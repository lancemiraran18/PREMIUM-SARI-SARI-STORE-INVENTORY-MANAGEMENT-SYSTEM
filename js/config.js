// Use ONLY the publishable (anon) key here. Never put the service_role key in browser code.
window.CFG = { url: 'https://bnsdlvnsgwhaoemuswfq.supabase.co', key: 'sb_publishable_-mU0KjxduZl80IGlAIY2bQ_pDOnOdWs', store: 'My Sari-Sari Store' };
window.db = supabase.createClient(CFG.url, CFG.key);
