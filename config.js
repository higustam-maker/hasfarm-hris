// Isi dari Supabase > Project Settings > API (anon key AMAN dipublikasikan; keamanan via RLS di schema.sql)
const CFG = {
  URL: "https://lhazkxwcfqspjuduonkn.supabase.co",
  // Legacy anon key (JWT)
  KEY: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxoYXpreHdjZnFzcGp1ZHVvbmtuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc2MjE0MjQsImV4cCI6MjExMzE5NzQyNH0.1nEWMa5Ss4s4N-EJbJcBG7jABCIONPyy_hydb27bILc",
  // Alternatif (publishable key): KEY: "sb_publishable__83x5dQAitdAfyH2XRAI2Q_w4K9hjw2",
  PERIOD_START: "2026-01-01",           // periode 14 harian (sesuai PARAMETER di Excel)
  COMPANIES: ["PT Sinar Equator"],      // tambahkan PT lain
  SITES: ["Cianjur"]                    // tambahkan site/kebun lain
};