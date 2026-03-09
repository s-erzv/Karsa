-- Seed data for Karsa
-- Create a sample company
INSERT INTO public.companies (id, name, address)
VALUES ('00000000-0000-0000-0000-000000000001', 'Karsa Demo Company', 'Jl. Sudirman No. 1, Jakarta');

-- Create sample customer statuses
INSERT INTO public.customer_statuses (status_name, company_id, sort_order, default_percentage)
VALUES 
('Regular', '00000000-0000-0000-0000-000000000001', 1, 0),
('VIP', '00000000-0000-0000-0000-000000000001', 2, 10);

-- Create sample categories
INSERT INTO public.categories (id, company_id, name)
VALUES 
('c0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', 'Beverages'),
('c0000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001', 'Supplies');

-- Create sample products
INSERT INTO public.products (id, company_id, name, category_id, stock, purchase_price)
VALUES 
('p0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', 'Mineral Water 19L', 'c0000000-0000-0000-0000-000000000001', 100, 15000),
('p0000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001', 'Mineral Water 600ml', 'c0000000-0000-0000-0000-000000000001', 500, 3000);

-- Create sample payment methods
INSERT INTO public.payment_methods (id, company_id, method_name, type)
VALUES 
('m0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', 'Cash', 'cash'),
('m0000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001', 'Bank Transfer', 'bank_transfer');

-- Create financial categories
INSERT INTO public.financial_categories (id, company_id, name, type)
VALUES 
('f0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', 'Sales Revenue', 'income'),
('f0000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001', 'Utility Bills', 'expense');
