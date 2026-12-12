# Supabase ile Ortak Talep Sistemi — Kurulum

Müşteri telefonundan yatırım bildirimi gönderir, sen panelde görüp onaylarsın.
Müşteri hiçbir şey kurmaz. Ücretsiz, kart istemez.

## Neden bu yol?

Cloudflare Worker'da senin kullanıcı adını bilmediğim için adresi tahmin edemiyorum.
Supabase'de adresi **sen kopyalayıp bana veriyorsun** — tek bir metin. Gerisi bende.

## Adımlar

### 1) Hesap aç (1 dk)
- supabase.com → Start your project → GitHub ile giriş (en hızlı)
- New project:
  - Name: `oyunportal`
  - Database Password: **bir şifre belirle, not et**
  - Region: `Frankfurt (eu-central-1)` — Türkiye'ye en yakın
  - Plan: **Free**
- Create new project → ~2 dakika kurulum bekler

### 2) Tabloyu oluştur (30 sn)
Sol menü → **SQL Editor** → **New query** → aşağıdakini yapıştır → **Run**

```sql
create table talepler (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  amount numeric not null check (amount > 0),
  method text default 'Havale / EFT',
  sender text not null,
  ref text default '',
  user_name text default '',
  user_email text default '',
  user_phone text default '',
  status text default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz default now(),
  decided_at timestamptz
);

alter table talepler enable row level security;

-- Müşteri: sadece talep EKLEYEBİLİR, okuyamaz
create policy "herkes talep ekleyebilir"
  on talepler for insert to anon with check (true);

-- Panel: sadece giriş yapmış (sen) okuyup güncelleyebilir
create policy "giris yapan okur"
  on talepler for select to authenticated using (true);
create policy "giris yapan gunceller"
  on talepler for update to authenticated using (true);

-- Müşteri kendi talebinin durumunu koduyla görebilsin
create or replace function talep_durum(p_code text)
returns table(status text, amount numeric)
language sql security definer as $$
  select t.status, t.amount from talepler t where t.code = p_code;
$$;
grant execute on function talep_durum(text) to anon;
```

### 3) Bilgileri bana ver (1 dk)
Sol menü → **Project Settings** → **API**

Şu iki değeri kopyala ve bana yaz:
- **Project URL** → `https://xxxxx.supabase.co`
- **anon / public key** → `eyJhbGci...` (uzun)

> 🔒 `anon` key herkese açık olabilir — sitenin içinde zaten duracak.
> ⚠️ **`service_role` key'i BANA VERME.** O tam yetkili, sadece sende kalsın.

### 4) Panel girişi
Bana URL + anon key verince paneli bağlarım. Panelde Supabase e-posta/şifre ile giriş yapacaksın:
- Supabase → **Authentication** → **Users** → **Add user** → kendi e-postan + şifre
- Panelde o e-posta/şifre ile giriş → talepleri görürsün

## Ne olacak sonra

| Kim | Ne yapar |
|---|---|
| Müşteri | Para Yatır → ad soyad + tutar → gönder. Bitti. |
| Sunucu | Talebi veritabanına yazar |
| Sen | Panelde görürsün → ✓ ONAYLA / ✕ REDDET |
| Müşteri | Onaylandığında bakiye artar |

Ücretsiz plan: 500 MB veritabanı, ayda 50.000 aktif kullanıcı. Bir bahis sitesi için başlangıçta fazlasıyla yeter.
