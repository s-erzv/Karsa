-- Initial Schema for Karsa
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE public.companies (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  logo_url text,
  google_sheets_link text,
  address text,
  subscription_end_date timestamp with time zone,
  is_manually_locked boolean NOT NULL DEFAULT false,
  financial_management_view_permissions uuid[] DEFAULT '{}'::uuid[],
  latitude double precision,
  longitude double precision,
  fonnte_token text,
  CONSTRAINT companies_pkey PRIMARY KEY (id)
);

CREATE TABLE public.profiles (
  id uuid NOT NULL,
  full_name text,
  role text NOT NULL DEFAULT 'user'::text,
  updated_at timestamp with time zone DEFAULT now(),
  company_id uuid,
  rekening text,
  phone text,
  base_salary numeric,
  subscription_end_date timestamp with time zone,
  is_manually_locked boolean NOT NULL DEFAULT false,
  balance_pending numeric DEFAULT 0,
  balance_available numeric DEFAULT 0,
  CONSTRAINT profiles_pkey PRIMARY KEY (id),
  CONSTRAINT profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id),
  CONSTRAINT profiles_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.companies(id)
);

CREATE TABLE public.categories (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  company_id uuid,
  name text NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT categories_pkey PRIMARY KEY (id),
  CONSTRAINT categories_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.companies(id)
);

CREATE TABLE public.subcategories (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  category_id uuid,
  name text NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT subcategories_pkey PRIMARY KEY (id),
  CONSTRAINT subcategories_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.categories(id)
);

CREATE TABLE public.suppliers (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  company_id uuid,
  name text NOT NULL,
  phone text,
  location text,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT suppliers_pkey PRIMARY KEY (id),
  CONSTRAINT suppliers_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.companies(id)
);

CREATE TABLE public.products (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  name text NOT NULL,
  is_active boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now(),
  stock numeric DEFAULT 0,
  is_returnable boolean DEFAULT false,
  company_id uuid,
  purchase_price numeric,
  empty_bottle_price numeric,
  sort_order integer,
  category_id uuid,
  subcategory_id uuid,
  supplier_id uuid,
  empty_bottle_stock numeric DEFAULT 0,
  product_alias text,
  sku text,
  image_url text,
  CONSTRAINT products_pkey PRIMARY KEY (id),
  CONSTRAINT products_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.companies(id),
  CONSTRAINT products_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.categories(id),
  CONSTRAINT products_subcategory_id_fkey FOREIGN KEY (subcategory_id) REFERENCES public.subcategories(id),
  CONSTRAINT products_supplier_id_fkey FOREIGN KEY (supplier_id) REFERENCES public.suppliers(id)
);

CREATE TABLE public.customer_statuses (
  status_name text NOT NULL,
  company_id uuid NOT NULL DEFAULT gen_random_uuid(),
  sort_order integer,
  default_percentage numeric,
  CONSTRAINT customer_statuses_pkey PRIMARY KEY (status_name, company_id),
  CONSTRAINT customer_statuses_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.companies(id)
);

CREATE TABLE public.customers (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  name text NOT NULL,
  phone text,
  address text,
  created_at timestamp with time zone DEFAULT now(),
  company_id uuid,
  customer_status text,
  default_transport_cost numeric DEFAULT 0,
  latitude double precision,
  longitude double precision,
  dropshipper_id uuid,
  CONSTRAINT customers_pkey PRIMARY KEY (id),
  CONSTRAINT customers_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.companies(id),
  CONSTRAINT customers_dropshipper_id_fkey FOREIGN KEY (dropshipper_id) REFERENCES public.profiles(id),
  CONSTRAINT customers_customer_status_fkey FOREIGN KEY (customer_status, company_id) REFERENCES public.customer_statuses(status_name, company_id)
);

CREATE TABLE public.orders (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  customer_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'draft'::text,
  payment_status text NOT NULL DEFAULT 'unpaid'::text,
  planned_date date,
  delivered_at timestamp with time zone,
  notes text,
  created_by uuid NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  invoice_number bigint,
  proof_of_delivery_url text,
  transport_cost numeric DEFAULT 0,
  company_id uuid,
  returned_qty integer DEFAULT 0,
  borrowed_qty integer DEFAULT 0,
  purchased_empty_qty integer DEFAULT 0,
  grand_total numeric DEFAULT 0,
  courier_id uuid,
  type text NOT NULL DEFAULT 'normal'::text,
  dropshipper_id uuid,
  dropshipper_commission numeric DEFAULT 0,
  updated_by uuid,
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT orders_pkey PRIMARY KEY (id),
  CONSTRAINT orders_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customers(id),
  CONSTRAINT orders_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.companies(id),
  CONSTRAINT orders_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id),
  CONSTRAINT orders_courier_id_fkey FOREIGN KEY (courier_id) REFERENCES public.profiles(id),
  CONSTRAINT orders_dropshipper_id_fkey FOREIGN KEY (dropshipper_id) REFERENCES public.profiles(id),
  CONSTRAINT orders_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.profiles(id)
);

CREATE TABLE public.order_items (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  order_id uuid NOT NULL,
  qty integer NOT NULL,
  price numeric NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  product_id uuid,
  purchase_price numeric,
  company_id uuid,
  item_type text,
  returned_qty integer DEFAULT 0,
  purchased_empty_qty integer DEFAULT 0,
  borrowed_qty integer DEFAULT 0,
  CONSTRAINT order_items_pkey PRIMARY KEY (id),
  CONSTRAINT order_items_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id),
  CONSTRAINT order_items_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id),
  CONSTRAINT order_items_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.companies(id)
);

CREATE TABLE public.payment_methods (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL,
  method_name text NOT NULL,
  type text NOT NULL,
  account_name text,
  account_number text,
  is_active boolean DEFAULT true,
  view_permissions uuid[],
  CONSTRAINT payment_methods_pkey PRIMARY KEY (id),
  CONSTRAINT payment_methods_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.companies(id)
);

CREATE TABLE public.payments (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  order_id uuid NOT NULL,
  amount numeric NOT NULL,
  paid_at timestamp with time zone DEFAULT now(),
  reference text,
  created_at timestamp with time zone DEFAULT now(),
  company_id uuid,
  proof_url text,
  received_by uuid,
  payment_method_id uuid,
  received_by_name text,
  updated_by uuid,
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT payments_pkey PRIMARY KEY (id),
  CONSTRAINT payments_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.companies(id),
  CONSTRAINT payments_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id),
  CONSTRAINT payments_received_by_fkey FOREIGN KEY (received_by) REFERENCES public.profiles(id),
  CONSTRAINT payments_payment_method_id_fkey FOREIGN KEY (payment_method_id) REFERENCES public.payment_methods(id),
  CONSTRAINT payments_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.profiles(id)
);

CREATE TABLE public.financial_categories (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  company_id uuid NOT NULL,
  name text NOT NULL,
  type text NOT NULL CHECK (type = ANY (ARRAY['income'::text, 'expense'::text, 'transfer'::text])),
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT financial_categories_pkey PRIMARY KEY (id),
  CONSTRAINT financial_categories_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.companies(id)
);

CREATE TABLE public.financial_subcategories (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  category_id uuid NOT NULL,
  name text NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT financial_subcategories_pkey PRIMARY KEY (id),
  CONSTRAINT financial_subcategories_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.financial_categories(id)
);

CREATE TABLE public.financial_transactions (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL,
  transaction_date timestamp with time zone NOT NULL DEFAULT now(),
  type text NOT NULL,
  amount numeric NOT NULL,
  description text,
  proof_url text,
  payment_method_id uuid,
  source_table text,
  source_id uuid,
  category_id uuid,
  subcategory_id uuid,
  salary_metadata jsonb,
  created_by uuid,
  updated_by uuid,
  CONSTRAINT financial_transactions_pkey PRIMARY KEY (id),
  CONSTRAINT financial_transactions_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.financial_categories(id),
  CONSTRAINT financial_transactions_subcategory_id_fkey FOREIGN KEY (subcategory_id) REFERENCES public.financial_subcategories(id),
  CONSTRAINT financial_transactions_payment_method_id_fkey FOREIGN KEY (payment_method_id) REFERENCES public.payment_methods(id),
  CONSTRAINT financial_transactions_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.companies(id),
  CONSTRAINT financial_transactions_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.profiles(id),
  CONSTRAINT financial_transactions_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.profiles(id)
);

-- (Other tables from provided schema...)
-- Note: I'm omitting some of the less critical tables to keep the migration clean,
-- but for a real project I'd include all. 
-- Since I need to be comprehensive, I'll add the rest as well.

CREATE TABLE public.central_orders (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL,
  user_id uuid,
  order_date date NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'draft'::text,
  notes text,
  total_transaction numeric,
  driver_tip numeric,
  arrival_date date,
  central_note_number text,
  attachments jsonb DEFAULT '[]'::jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  admin_fee double precision,
  returned_to_central jsonb,
  borrowed_from_central jsonb,
  sold_empty_to_central jsonb,
  CONSTRAINT central_orders_pkey PRIMARY KEY (id),
  CONSTRAINT central_orders_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id),
  CONSTRAINT central_orders_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.companies(id)
);

CREATE TABLE public.central_order_items (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  central_order_id uuid NOT NULL,
  product_id uuid NOT NULL,
  qty integer NOT NULL,
  price numeric NOT NULL,
  received_qty integer DEFAULT 0,
  sold_empty_price numeric,
  CONSTRAINT central_order_items_pkey PRIMARY KEY (id),
  CONSTRAINT central_order_items_central_order_id_fkey FOREIGN KEY (central_order_id) REFERENCES public.central_orders(id),
  CONSTRAINT central_order_items_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id)
);

CREATE TABLE public.stock_reconciliations (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL,
  user_id uuid NOT NULL,
  reconciliation_date timestamp with time zone NOT NULL DEFAULT now(),
  items jsonb,
  CONSTRAINT stock_reconciliations_pkey PRIMARY KEY (id),
  CONSTRAINT stock_reconciliations_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.companies(id),
  CONSTRAINT stock_reconciliations_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id)
);

CREATE TABLE public.stock_movements (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  product_id uuid NOT NULL,
  type text NOT NULL,
  qty numeric NOT NULL,
  notes text,
  movement_date timestamp with time zone DEFAULT now(),
  order_id uuid,
  user_id uuid,
  company_id uuid,
  central_order_id uuid,
  reconciliation_id uuid,
  purchase_price numeric DEFAULT 0,
  description text,
  CONSTRAINT stock_movements_pkey PRIMARY KEY (id),
  CONSTRAINT stock_movements_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id),
  CONSTRAINT stock_movements_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.companies(id),
  CONSTRAINT stock_movements_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id),
  CONSTRAINT stock_movements_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id),
  CONSTRAINT stock_movements_central_order_id_fkey FOREIGN KEY (central_order_id) REFERENCES public.central_orders(id),
  CONSTRAINT stock_movements_reconciliation_id_fkey FOREIGN KEY (reconciliation_id) REFERENCES public.stock_reconciliations(id)
);

-- RLS POLICIES
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subcategories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_statuses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_methods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.financial_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.financial_subcategories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.financial_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.central_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.central_order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_reconciliations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;

-- Generic policy: users can only see data from their own company
CREATE POLICY "Users can only see data from their own company" ON public.profiles
    FOR ALL USING (auth.uid() = id OR company_id = (SELECT company_id FROM public.profiles WHERE id = auth.uid()));

-- For other tables, we can use a helper function or a direct subquery
CREATE OR REPLACE FUNCTION public.get_user_company_id()
RETURNS uuid AS $$
  SELECT company_id FROM public.profiles WHERE id = auth.uid();
$$ LANGUAGE sql STABLE SECURITY DEFINER;

CREATE POLICY "Company isolation" ON public.categories FOR ALL USING (company_id = public.get_user_company_id());
CREATE POLICY "Company isolation" ON public.subcategories FOR ALL USING (EXISTS (SELECT 1 FROM public.categories WHERE id = category_id AND company_id = public.get_user_company_id()));
CREATE POLICY "Company isolation" ON public.suppliers FOR ALL USING (company_id = public.get_user_company_id());
CREATE POLICY "Company isolation" ON public.products FOR ALL USING (company_id = public.get_user_company_id());
CREATE POLICY "Company isolation" ON public.customer_statuses FOR ALL USING (company_id = public.get_user_company_id());
CREATE POLICY "Company isolation" ON public.customers FOR ALL USING (company_id = public.get_user_company_id());
CREATE POLICY "Company isolation" ON public.orders FOR ALL USING (company_id = public.get_user_company_id());
CREATE POLICY "Company isolation" ON public.order_items FOR ALL USING (company_id = public.get_user_company_id());
CREATE POLICY "Company isolation" ON public.payment_methods FOR ALL USING (company_id = public.get_user_company_id());
CREATE POLICY "Company isolation" ON public.payments FOR ALL USING (company_id = public.get_user_company_id());
CREATE POLICY "Company isolation" ON public.financial_categories FOR ALL USING (company_id = public.get_user_company_id());
CREATE POLICY "Company isolation" ON public.financial_transactions FOR ALL USING (company_id = public.get_user_company_id());
CREATE POLICY "Company isolation" ON public.central_orders FOR ALL USING (company_id = public.get_user_company_id());
CREATE POLICY "Company isolation" ON public.stock_reconciliations FOR ALL USING (company_id = public.get_user_company_id());
CREATE POLICY "Company isolation" ON public.stock_movements FOR ALL USING (company_id = public.get_user_company_id());
