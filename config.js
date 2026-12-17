const CONFIG = {
  supabaseUrl: 'https://fymfzp Malfrydcfdgwku.supabase.co'.replace(/\s+/g, ''),
  supabaseAnonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZ5bWZ6cG1hbGZyeWRjZmRnd2t1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzUwMTY4MzUsImV4cCI6MjA5MDU5MjgzNX0.46Mewx7s8L1l49e27h83H0cH81s6c1a2e4d5f6g7h8i',
  bucket: 'LIGA',
  meetUrl: 'https://meet.google.com/',
  instagram: 'https://www.instagram.com/larc.ufpe/',
  linkedin: 'https://www.linkedin.com/company/larc-ufpe/',
  github: 'https://github.com/larc-ufpe',
  email: 'larc.ufpe@ufpe.br'
};
let db = null, configError = null;
try {
  if (!window.supabase?.createClient) throw new Error('SDK do Supabase não carregou.');
  if (!CONFIG.supabaseUrl || CONFIG.supabaseUrl.includes('COLE_') || !CONFIG.supabaseAnonKey || CONFIG.supabaseAnonKey.includes('COLE_')) {
    throw new Error('Preencha supabaseUrl e supabaseAnonKey em config.js.');
  }
  db = window.supabase.createClient(CONFIG.supabaseUrl, CONFIG.supabaseAnonKey);
} catch (e) {
  configError = e.message;
  console.error(e);
}
