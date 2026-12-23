-- EliteWear POS Premium Men's Wear Billing & Inventory Management System Database Schema
-- Database: elitewear_pos

CREATE DATABASE IF NOT EXISTS elitewear_pos;
USE elitewear_pos;

-- 1. ROLES & PERMISSIONS
CREATE TABLE IF NOT EXISTS roles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(50) NOT NULL UNIQUE,
    description VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS permissions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    description VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS role_permissions (
    role_id INT NOT NULL,
    permission_id INT NOT NULL,
    PRIMARY KEY (role_id, permission_id),
    FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE,
    FOREIGN KEY (permission_id) REFERENCES permissions(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 2. USERS
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL, -- BCrypt Hash
    email VARCHAR(100) NOT NULL UNIQUE,
    phone VARCHAR(15),
    role_id INT NOT NULL,
    status VARCHAR(20) DEFAULT 'ACTIVE', -- ACTIVE, INACTIVE
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (role_id) REFERENCES roles(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 3. CATEGORIES & BRANDS
CREATE TABLE IF NOT EXISTS categories (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    parent_id INT NULL,
    status VARCHAR(20) DEFAULT 'ACTIVE',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (parent_id) REFERENCES categories(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS brands (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    logo_url VARCHAR(255),
    country VARCHAR(100) DEFAULT 'India',
    status VARCHAR(20) DEFAULT 'ACTIVE',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 4. SUPPLIERS
CREATE TABLE IF NOT EXISTS suppliers (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    contact_person VARCHAR(100),
    phone VARCHAR(15) NOT NULL,
    email VARCHAR(100),
    address TEXT,
    gst_number VARCHAR(15),
    outstanding_balance DECIMAL(12, 2) DEFAULT 0.00,
    status VARCHAR(20) DEFAULT 'ACTIVE',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 5. PRODUCTS
CREATE TABLE IF NOT EXISTS products (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    barcode VARCHAR(50) UNIQUE,
    sku VARCHAR(50) UNIQUE,
    category_id INT,
    brand_id INT,
    color VARCHAR(30),
    size VARCHAR(10), -- S, M, L, XL, XXL, 38, 40, 42, etc.
    fabric VARCHAR(50), -- Cotton, Linen, Polyester, Denim, Wool
    fit_type VARCHAR(50), -- Slim Fit, Regular Fit, Custom Fit
    sleeve_type VARCHAR(50), -- Full Sleeve, Half Sleeve, Sleeveless
    pattern VARCHAR(50), -- Solid, Printed, Checked, Striped
    gst_percentage DECIMAL(5, 2) DEFAULT 5.00, -- GST rate
    purchase_price DECIMAL(10, 2) NOT NULL,
    selling_price DECIMAL(10, 2) NOT NULL,
    mrp DECIMAL(10, 2) NOT NULL,
    discount_percentage DECIMAL(5, 2) DEFAULT 0.00,
    stock INT DEFAULT 0,
    minimum_stock INT DEFAULT 5,
    supplier_id INT,
    description TEXT,
    image_url VARCHAR(255),
    status VARCHAR(20) DEFAULT 'ACTIVE', -- ACTIVE, INACTIVE, OUT_OF_STOCK
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL,
    FOREIGN KEY (brand_id) REFERENCES brands(id) ON DELETE SET NULL,
    FOREIGN KEY (supplier_id) REFERENCES suppliers(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 6. CUSTOMERS
CREATE TABLE IF NOT EXISTS customers (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    phone VARCHAR(15) NOT NULL UNIQUE,
    email VARCHAR(100),
    address TEXT,
    gst_number VARCHAR(15),
    birthday DATE,
    anniversary DATE,
    loyalty_points INT DEFAULT 0,
    membership_status VARCHAR(30) DEFAULT 'SILVER', -- SILVER, GOLD, PLATINUM
    wallet_balance DECIMAL(10, 2) DEFAULT 0.00,
    outstanding_balance DECIMAL(10, 2) DEFAULT 0.00,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 7. SALES (ORDERS)
CREATE TABLE IF NOT EXISTS sales (
    id INT AUTO_INCREMENT PRIMARY KEY,
    customer_id INT,
    cashier_id INT NOT NULL,
    sale_number VARCHAR(50) NOT NULL UNIQUE,
    subtotal DECIMAL(12, 2) NOT NULL,
    discount_amount DECIMAL(12, 2) DEFAULT 0.00,
    coupon_code VARCHAR(30),
    gst_amount DECIMAL(12, 2) NOT NULL,
    total_amount DECIMAL(12, 2) NOT NULL,
    paid_amount DECIMAL(12, 2) NOT NULL,
    payment_status VARCHAR(30) NOT NULL, -- PAID, PARTIALLY_PAID, UNPAID, REFUNDED
    payment_method VARCHAR(50) NOT NULL, -- CASH, CARD, UPI, WALLET, SPLIT
    split_payments TEXT, -- JSON holding breakdown (e.g. {"CASH": 500, "UPI": 1200})
    hold_status BOOLEAN DEFAULT FALSE,
    cart_notes TEXT,
    sale_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (customer_id) REFERENCES customers(id),
    FOREIGN KEY (cashier_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 8. SALE ITEMS
CREATE TABLE IF NOT EXISTS sale_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    sale_id INT NOT NULL,
    product_id INT NOT NULL,
    quantity INT NOT NULL,
    unit_price DECIMAL(10, 2) NOT NULL,
    mrp DECIMAL(10, 2) NOT NULL,
    discount_percentage DECIMAL(5, 2) DEFAULT 0.00,
    gst_percentage DECIMAL(5, 2) DEFAULT 5.00,
    subtotal DECIMAL(12, 2) NOT NULL,
    FOREIGN KEY (sale_id) REFERENCES sales(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 9. PAYMENTS
CREATE TABLE IF NOT EXISTS payments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    sale_id INT NULL,
    purchase_id INT NULL,
    amount DECIMAL(12, 2) NOT NULL,
    payment_method VARCHAR(50) NOT NULL,
    transaction_reference VARCHAR(100),
    payment_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    notes VARCHAR(255),
    FOREIGN KEY (sale_id) REFERENCES sales(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 10. RETURNS & REFUNDS
CREATE TABLE IF NOT EXISTS returns (
    id INT AUTO_INCREMENT PRIMARY KEY,
    sale_id INT NOT NULL,
    customer_id INT,
    total_refund_amount DECIMAL(12, 2) NOT NULL,
    reason TEXT,
    status VARCHAR(30) DEFAULT 'COMPLETED', -- COMPLETED, PENDING
    return_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (sale_id) REFERENCES sales(id),
    FOREIGN KEY (customer_id) REFERENCES customers(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS return_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    return_id INT NOT NULL,
    product_id INT NOT NULL,
    quantity INT NOT NULL,
    refund_amount DECIMAL(10, 2) NOT NULL,
    FOREIGN KEY (return_id) REFERENCES returns(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 11. INVENTORY ADJUSTMENTS & LEDGER
CREATE TABLE IF NOT EXISTS inventory_adjustments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    product_id INT NOT NULL,
    adjustment_type VARCHAR(20) NOT NULL, -- STOCK_IN, STOCK_OUT, DAMAGE, ADJUSTMENT, TRANSFER, RETURN
    quantity INT NOT NULL,
    reason VARCHAR(255),
    adjusted_by INT,
    adjustment_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    warehouse_name VARCHAR(100) DEFAULT 'Main Store',
    rack_location VARCHAR(50),
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
    FOREIGN KEY (adjusted_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 12. EXPENSES
CREATE TABLE IF NOT EXISTS expenses (
    id INT AUTO_INCREMENT PRIMARY KEY,
    category VARCHAR(100) NOT NULL, -- Rent, Electricity, Salaries, Stationery, Maintenance, Marketing
    amount DECIMAL(12, 2) NOT NULL,
    description TEXT,
    payment_method VARCHAR(50) DEFAULT 'CASH',
    vendor VARCHAR(100),
    expense_date DATE NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 13. EMPLOYEES & ATTENDANCE
CREATE TABLE IF NOT EXISTS employees (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    phone VARCHAR(15) NOT NULL,
    email VARCHAR(100),
    address TEXT,
    salary DECIMAL(12, 2) DEFAULT 0.00,
    designation VARCHAR(100) DEFAULT 'Salesman',
    status VARCHAR(20) DEFAULT 'ACTIVE',
    date_of_joining DATE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS attendance (
    id INT AUTO_INCREMENT PRIMARY KEY,
    employee_id INT NOT NULL,
    date DATE NOT NULL,
    check_in TIME,
    check_out TIME,
    status VARCHAR(20) DEFAULT 'PRESENT', -- PRESENT, ABSENT, LEAVE, HALF_DAY
    FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE,
    UNIQUE KEY (employee_id, date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 14. SYSTEM SETTINGS
CREATE TABLE IF NOT EXISTS settings (
    id INT AUTO_INCREMENT PRIMARY KEY,
    setting_key VARCHAR(100) NOT NULL UNIQUE,
    setting_value TEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 15. NOTIFICATIONS
CREATE TABLE IF NOT EXISTS notifications (
    id INT AUTO_INCREMENT PRIMARY KEY,
    message VARCHAR(255) NOT NULL,
    type VARCHAR(50) DEFAULT 'INFO', -- INFO, WARNING, SUCCESS, DANGER
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 16. AUDIT LOGS
CREATE TABLE IF NOT EXISTS audit_logs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NULL,
    action VARCHAR(100) NOT NULL, -- LOGIN, LOGOUT, CREATE_SALE, DELETE_PRODUCT, etc.
    target_module VARCHAR(100) NOT NULL,
    details TEXT,
    ip_address VARCHAR(50),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- =========================================================================
-- SEED DATA INITIALIZATION
-- =========================================================================

-- 1. Roles Seed
INSERT INTO roles (id, name, description) VALUES
(1, 'ROLE_ADMIN', 'System Administrator with full access rights'),
(2, 'ROLE_MANAGER', 'Store Manager managing billing, inventory, and reports'),
(3, 'ROLE_CASHIER', 'Cashier allowed to perform billing, checkouts, and basic customer operations')
ON DUPLICATE KEY UPDATE description=VALUES(description);

-- 2. Permissions Seed (For reference/extensibility)
INSERT INTO permissions (id, name, description) VALUES
(1, 'MANAGE_USERS', 'Create, update and delete users'),
(2, 'MANAGE_INVENTORY', 'Manage products, stock edits, adjustments'),
(3, 'POS_BILLING', 'Generate sales, hold/resume bills, process payments'),
(4, 'VIEW_REPORTS', 'Access reports, profit statements, analytics'),
(5, 'MANAGE_SETTINGS', 'Update business and printer configurations')
ON DUPLICATE KEY UPDATE description=VALUES(description);

INSERT INTO role_permissions (role_id, permission_id) VALUES
(1, 1), (1, 2), (1, 3), (1, 4), (1, 5),
(2, 2), (2, 3), (2, 4),
(3, 3)
ON DUPLICATE KEY UPDATE role_id=role_id;

-- Default password: password123 (BCrypt hash verified with Spring BCryptPasswordEncoder)
INSERT INTO users (id, username, password, email, phone, role_id, status) VALUES
(1, 'admin', '$2a$10$e3nNpE6gny28W/NixHyOFuX2bWQD.ivBCDrIjQpL/n6w5P18BaM76', 'admin@theriders.com', '9876543210', 1, 'ACTIVE'),
(2, 'manager', '$2a$10$e3nNpE6gny28W/NixHyOFuX2bWQD.ivBCDrIjQpL/n6w5P18BaM76', 'manager@theriders.com', '9876543211', 2, 'ACTIVE'),
(3, 'cashier', '$2a$10$e3nNpE6gny28W/NixHyOFuX2bWQD.ivBCDrIjQpL/n6w5P18BaM76', 'cashier@theriders.com', '9876543212', 3, 'ACTIVE')
ON DUPLICATE KEY UPDATE username=username;

-- 4. Categories Seed
INSERT INTO categories (id, name, parent_id, status) VALUES
(1, 'Shirts', NULL, 'ACTIVE'),
(2, 'Trousers', NULL, 'ACTIVE'),
(3, 'Suits & Blazers', NULL, 'ACTIVE'),
(4, 'Jeans', NULL, 'ACTIVE'),
(5, 'Casual Shirts', 1, 'ACTIVE'),
(6, 'Formal Shirts', 1, 'ACTIVE')
ON DUPLICATE KEY UPDATE name=name;

-- 5. Brands Seed
INSERT INTO brands (id, name, logo_url, country, status) VALUES
(1, 'Louis Philippe', 'louis_philippe.png', 'India', 'ACTIVE'),
(2, 'Allen Solly', 'allen_solly.png', 'India', 'ACTIVE'),
(3, 'Raymond', 'raymond.png', 'India', 'ACTIVE'),
(4, 'Peter England', 'peter_england.png', 'India', 'ACTIVE'),
(5, 'Levi\'s', 'levis.png', 'USA', 'ACTIVE')
ON DUPLICATE KEY UPDATE name=name;

-- 6. Suppliers Seed
INSERT INTO suppliers (id, name, contact_person, phone, email, address, gst_number, outstanding_balance, status) VALUES
(1, 'Elite Apparel Distributors', 'Rajesh Kumar', '9123456789', 'rajesh@eliteapparel.com', '12, Fashion Complex, Tiruppur, TN', '33AAACE1234F1Z1', 12500.00, 'ACTIVE'),
(2, 'Premium Denim Mills', 'Amit Shah', '9812345670', 'contact@premiumdenims.com', 'Block B, GIDC Estate, Ahmedabad, GJ', '24AABCP5678Q1Z2', 0.00, 'ACTIVE')
ON DUPLICATE KEY UPDATE name=name;

-- 7. Products Seed
INSERT INTO products (id, name, barcode, sku, category_id, brand_id, color, size, fabric, fit_type, sleeve_type, pattern, gst_percentage, purchase_price, selling_price, mrp, discount_percentage, stock, minimum_stock, supplier_id, description, status) VALUES
(1, 'Louis Philippe Formal White Shirt', '8901234560012', 'LP-FS-WHT-38', 6, 1, 'White', '38', 'Cotton', 'Slim Fit', 'Full Sleeve', 'Solid', 5.00, 1200.00, 2499.00, 2499.00, 10.00, 25, 5, 1, 'Premium luxury white formal shirt from Louis Philippe, made of 100% Giza Cotton.', 'ACTIVE'),
(2, 'Allen Solly Checked Casual Shirt', '8901234560029', 'AS-CS-CHK-M', 5, 2, 'Navy Blue', 'M', 'Cotton-Linen', 'Regular Fit', 'Full Sleeve', 'Checked', 5.00, 950.00, 1899.00, 1899.00, 0.00, 18, 5, 1, 'Stylish casual cotton linen checked shirt from Allen Solly.', 'ACTIVE'),
(3, 'Raymond Premium Navy Blazer', '8901234560036', 'RY-BZ-NVY-40', 3, 3, 'Navy Blue', '40', 'Wool Blend', 'Slim Fit', 'Full Sleeve', 'Solid', 12.00, 3500.00, 6999.00, 7499.00, 15.00, 8, 3, 1, 'Elegant navy blue single-breasted formal blazer from Raymond.', 'ACTIVE'),
(4, 'Levi\'s 511 Slim Fit Jeans', '8901234560043', 'LV-JN-511-32', 4, 5, 'Indigo', '32', 'Denim', 'Slim Fit', 'N/A', 'Solid', 12.00, 1500.00, 3299.00, 3299.00, 5.00, 4, 6, 2, 'Classic Levi\'s 511 slim fit indigo denim jeans.', 'ACTIVE'), -- Low stock (4 < 6)
(5, 'Peter England Formal Black Trouser', '8901234560050', 'PE-TR-BLK-30', 2, 4, 'Black', '30', 'Poly-Viscose', 'Slim Fit', 'N/A', 'Solid', 5.00, 800.00, 1599.00, 1599.00, 20.00, 30, 8, 1, 'Smart corporate black trousers by Peter England.', 'ACTIVE')
ON DUPLICATE KEY UPDATE name=name;

-- 8. Customers Seed
INSERT INTO customers (id, name, phone, email, address, gst_number, birthday, anniversary, loyalty_points, membership_status, wallet_balance, outstanding_balance, notes) VALUES
(1, 'Walk-in Customer', '0000000000', 'walkin@theriders.com', 'N/A', NULL, NULL, NULL, 0, 'SILVER', 0.00, 0.00, 'Standard walk-in transactions'),
(2, 'Aditya Sharma', '9876543219', 'aditya.sharma@gmail.com', 'Flat 402, Green Glen Layout, Bangalore', NULL, '1990-08-15', '2018-11-20', 250, 'GOLD', 120.00, 0.00, 'Prefers slim-fit shirts, size 40'),
(3, 'Vikram Malhotra', '9988776655', 'vikram.m@corporates.com', 'Villa 23, Palm Meadows, Bangalore', '29AAACV9876D1Z5', '1985-05-12', NULL, 1200, 'PLATINUM', 500.00, 0.00, 'VIP Customer, corporate apparel orders')
ON DUPLICATE KEY UPDATE name=name;

-- 9. Expenses Seed
INSERT INTO expenses (id, category, amount, description, payment_method, vendor, expense_date) VALUES
(1, 'Rent', 45000.00, 'Monthly store rent for July 2026', 'UPI', 'Commercial Spaces Corp', '2026-07-01'),
(2, 'Electricity', 8500.00, 'Electricity bill for BESCOM', 'CARD', 'BESCOM', '2026-07-10'),
(3, 'Stationery', 1200.00, 'Thermal billing paper rolls (100 rolls)', 'CASH', 'Sri Krishna Stationers', '2026-07-15')
ON DUPLICATE KEY UPDATE category=category;

-- 10. Settings Seed
INSERT INTO settings (setting_key, setting_value) VALUES
('shop_name', 'THE RIDERS MENS WEAR'),
('shop_address', 'NEAR BAJAJ SHOWROOM, VAIYAPAMALAI, RASIPURAM - THITUCHENGODU MAIN ROAD'),
('shop_phone', '9942443037'),
('owner_phone_number', '9942443037'),
('shop_email', 'billing@theriders.com'),
('shop_gstin', '29ABCDE1234F1Z5'),
('currency_symbol', '₹'),
('invoice_footer_terms', 'Thank you for shopping at THE RIDERS MENS WEAR! Goods once sold can be exchanged within 7 days in brand-new condition with original tags and invoice. No cash refunds.'),
('receipt_printer_type', 'thermal_80mm')
ON DUPLICATE KEY UPDATE setting_key=setting_key;

-- 11. Employees Seed
INSERT INTO employees (id, name, phone, email, address, salary, designation, status, date_of_joining) VALUES
(1, 'Rohan Verma', '9898989801', 'rohan@theriders.com', 'Koramangala, Bangalore', 25000.00, 'Sales Associate', 'ACTIVE', '2025-01-10'),
(2, 'Meera Sen', '9898989802', 'meera@theriders.com', 'HSR Layout, Bangalore', 28000.00, 'Senior Cashier', 'ACTIVE', '2024-06-15')
ON DUPLICATE KEY UPDATE name=name;

-- 12. Attendance Seed
INSERT INTO attendance (employee_id, date, check_in, check_out, status) VALUES
(1, '2026-07-26', '09:50:00', '21:05:00', 'PRESENT'),
(2, '2026-07-26', '09:45:00', '21:00:00', 'PRESENT')
ON DUPLICATE KEY UPDATE status=status;

-- 13. Audit Log Seed (idempotent — avoid duplicate rows on restart)
INSERT INTO audit_logs (user_id, action, target_module, details, ip_address)
SELECT 1, 'SYSTEM_INIT', 'Database', 'Initial seeding and database schema setup completed successfully.', '127.0.0.1'
WHERE NOT EXISTS (
    SELECT 1 FROM audit_logs WHERE action = 'SYSTEM_INIT' AND target_module = 'Database'
);
