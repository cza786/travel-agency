-- First Class Drive PostgreSQL Schema (Docker / VPS)

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Bookings table
CREATE TABLE IF NOT EXISTS public.bookings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reference_id TEXT UNIQUE NOT NULL,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT NOT NULL,
    pickup TEXT NOT NULL,
    dropoff TEXT NOT NULL,
    date TEXT NOT NULL,
    time TEXT NOT NULL,
    flight_number TEXT,
    passengers INTEGER DEFAULT 2,
    luggage INTEGER DEFAULT 2,
    vehicle TEXT DEFAULT 'Mercedes-Benz V-Klasse / Vito',
    notes TEXT,
    locale TEXT DEFAULT 'de',
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'completed', 'cancelled')),
    created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_bookings_created_at ON public.bookings (created_at DESC);

-- 2. Rentals table
CREATE TABLE IF NOT EXISTS public.rentals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reference_id TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT NOT NULL,
    pickup TEXT NOT NULL,
    start_date TEXT NOT NULL,
    end_date TEXT NOT NULL,
    notes TEXT,
    locale TEXT DEFAULT 'de',
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'completed', 'cancelled')),
    created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_rentals_created_at ON public.rentals (created_at DESC);

-- 3. Contact messages table
CREATE TABLE IF NOT EXISTS public.contact_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    message TEXT NOT NULL,
    locale TEXT DEFAULT 'de',
    status TEXT DEFAULT 'unread' CHECK (status IN ('unread', 'read', 'replied')),
    created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_contact_messages_created_at ON public.contact_messages (created_at DESC);

-- 4. Dynamic prices table
CREATE TABLE IF NOT EXISTS public.prices (
    id TEXT PRIMARY KEY,
    category TEXT NOT NULL DEFAULT 'service',
    service TEXT NOT NULL,
    price TEXT NOT NULL,
    numeric_price NUMERIC NOT NULL DEFAULT 0,
    unit TEXT,
    status TEXT DEFAULT 'Active',
    icon TEXT DEFAULT 'car',
    description TEXT,
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- 5. Site settings table (synced between Admin Settings & Customer Website)
CREATE TABLE IF NOT EXISTS public.site_settings (
    id TEXT PRIMARY KEY DEFAULT 'default',
    company_name TEXT NOT NULL DEFAULT 'First Class Drive',
    support_email TEXT NOT NULL DEFAULT 'info@taxizell.at',
    phone_number TEXT NOT NULL DEFAULT '+43 660 2276300',
    whatsapp_number TEXT NOT NULL DEFAULT '436602276300',
    location TEXT NOT NULL DEFAULT 'Zell am See, Österreich',
    opening_hours TEXT NOT NULL DEFAULT '24/7',
    default_locale TEXT NOT NULL DEFAULT 'de',
    logo_url TEXT,
    whatsapp_notifications BOOLEAN NOT NULL DEFAULT true,
    email_notifications BOOLEAN NOT NULL DEFAULT true,
    updated_at TIMESTAMPTZ DEFAULT now()
);

INSERT INTO public.site_settings (id) VALUES ('default') ON CONFLICT (id) DO NOTHING;

-- 6. Admin team members table
CREATE TABLE IF NOT EXISTS public.admin_users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    phone TEXT DEFAULT '',
    role TEXT NOT NULL DEFAULT 'Operations Manager',
    status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Pending', 'Inactive')),
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Seed initial prices (services, fixed routes, airport routes, km rates, official municipal taximeter tariffs)
INSERT INTO public.prices (id, category, service, price, numeric_price, unit, status, icon, description) VALUES
('srv-airport', 'service', 'Airport Transfer', '€ 80.00', 80, NULL, 'Active', 'plane', NULL),
('srv-city', 'service', 'City Ride', '€ 50.00', 50, NULL, 'Active', 'car', NULL),
('srv-excursion', 'service', 'Excursion Tour', '€ 120.00', 120, NULL, 'Active', 'mountain', NULL),
('srv-business', 'service', 'Business Transfer', '€ 90.00', 90, NULL, 'Active', 'briefcase', NULL),
('srv-group', 'service', 'Group Transfer', '€ 150.00', 150, NULL, 'Active', 'users', NULL),
('srv-bicycle', 'service', 'Bicycle Transfer', '€ 40.00', 40, NULL, 'Active', 'bike', NULL),
('szg-zas', 'fixed_route', 'Salzburg Flughafen → Zell am See / Kaprun', '220 €', 220, NULL, 'Active', 'plane', NULL),
('szg-saalbach', 'fixed_route', 'Salzburg Flughafen → Saalbach', '240 €', 240, NULL, 'Active', 'plane', NULL),
('muc-zas', 'fixed_route', 'München Flughafen → Zell am See / Kaprun', '480 €', 480, NULL, 'Active', 'plane', NULL),
('muc-saalbach', 'fixed_route', 'München Flughafen → Saalbach', '500 €', 500, NULL, 'Active', 'plane', NULL),
('vie-zas', 'fixed_route', 'Wien Flughafen → Zell am See / Kaprun', '800 €', 800, NULL, 'Active', 'plane', NULL),
('mil-zas', 'fixed_route', 'Mailand → Zell am See / Kaprun', '1.200 €', 1200, NULL, 'Active', 'car', NULL),
('inl-zas', 'fixed_route', 'Interlaken → Zell am See', '1.200 €', 1200, NULL, 'Active', 'mountain', NULL),
('inn-zas', 'fixed_route', 'Innsbruck Flughafen → Zell am See / Kaprun', '400 €', 400, NULL, 'Active', 'plane', NULL),
('air-r1', 'airport_route', 'Zell am See ↔ Salzburg', '220 €', 220, NULL, 'Active', 'plane', NULL),
('air-r2', 'airport_route', 'Zell am See ↔ München', '480 €', 480, NULL, 'Active', 'plane', NULL),
('air-r3', 'airport_route', 'Zell am See ↔ Innsbruck', '450 €', 450, NULL, 'Active', 'plane', NULL),
('air-r4', 'airport_route', 'Zell am See ↔ Wien', '800 €', 800, NULL, 'Active', 'plane', NULL),
('km-short', 'km_rate', 'Kurzstrecken (< 50 km)', '3.10 € / km', 3.10, '€ / km', 'Active', 'car', NULL),
('km-long', 'km_rate', 'Langstrecken (> 50 km)', '2.80 € / km', 2.80, '€ / km', 'Active', 'car', NULL),
('saalbach-base-day', 'taximeter', 'Saalbach-Hinterglemm Grundtaxe (Tag 6:00 - 21:00)', '€ 8,80', 8.80, NULL, 'Active', 'car', 'Inkl. 500 m Wegstrecke und 170,34 s Wartezeit'),
('saalbach-base-night', 'taximeter', 'Saalbach-Hinterglemm Grundtaxe (Nacht / Sonn- & Feiertage)', '€ 9,80', 9.80, NULL, 'Active', 'car', 'Inkl. 500 m Wegstrecke und 170,34 s Wartezeit'),
('saalbach-dist-1', 'taximeter', 'Saalbach Streckentaxe I', '€ 0,30', 0.30, NULL, 'Active', 'car', 'je begonnene 61,17 m'),
('saalbach-dist-2', 'taximeter', 'Saalbach Streckentaxe II', '€ 0,30', 0.30, NULL, 'Active', 'car', 'je begonnene 97,78 m'),
('saalbach-time', 'taximeter', 'Saalbach Zeittaxe', '€ 0,30', 0.30, NULL, 'Active', 'car', 'je angefangene 20,85 Sekunden'),
('zell-base-day', 'taximeter', 'Zell am See/Kaprun Grundtaxe (Tag 6:00 - 21:00)', '€ 7,60', 7.60, NULL, 'Active', 'car', 'Inkl. 1.350 m Wegstrecke oder 322,07 s Wartezeit'),
('zell-base-night', 'taximeter', 'Zell am See/Kaprun Grundtaxe (Nacht / Sonn- & Feiertage)', '€ 8,80', 8.80, NULL, 'Active', 'car', 'Inkl. 1.350 m Wegstrecke oder 322,07 s Wartezeit'),
('zell-dist', 'taximeter', 'Zell am See/Kaprun Streckentaxe', '€ 0,30', 0.30, NULL, 'Active', 'car', 'je begonnene 97,78 m'),
('zell-time', 'taximeter', 'Zell am See/Kaprun Zeittaxe', '€ 0,30', 0.30, NULL, 'Active', 'car', 'je angefangene 23,34 Sekunden'),
('zell-surcharge', 'taximeter', 'Zell am See/Kaprun Zuschlag', '€ 3,70', 3.70, NULL, 'Active', 'car', NULL)
ON CONFLICT (id) DO NOTHING;
