CREATE TABLE IF NOT EXISTS students (
  student_id INT PRIMARY KEY AUTO_INCREMENT,
  usn VARCHAR(20) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  branch VARCHAR(10) NOT NULL,
  cgpa DOUBLE NOT NULL,
  backlogs INT NOT NULL DEFAULT 0,
  CONSTRAINT chk_cgpa CHECK (cgpa BETWEEN 0 AND 10),
  CONSTRAINT chk_backlogs CHECK (backlogs >= 0)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS companies (
  company_id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(120) NOT NULL UNIQUE,
  email VARCHAR(190) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS job_listings (
  job_id INT PRIMARY KEY AUTO_INCREMENT,
  company_id INT NOT NULL,
  role VARCHAR(160) NOT NULL,
  package_lpa DOUBLE NOT NULL,
  min_cgpa DOUBLE NOT NULL,
  max_backlogs INT NOT NULL DEFAULT 0,
  deadline VARCHAR(32) NULL,
  FOREIGN KEY (company_id) REFERENCES companies(company_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS job_allowed_branches (
  job_id INT NOT NULL,
  branch VARCHAR(10) NOT NULL,
  PRIMARY KEY (job_id, branch),
  FOREIGN KEY (job_id) REFERENCES job_listings(job_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS applications (
  application_id INT PRIMARY KEY AUTO_INCREMENT,
  student_id INT NOT NULL,
  job_id INT NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'Applied',
  applied_on DATE NOT NULL DEFAULT (CURRENT_DATE),
  UNIQUE KEY uq_student_job (student_id, job_id),
  FOREIGN KEY (student_id) REFERENCES students(student_id),
  FOREIGN KEY (job_id) REFERENCES job_listings(job_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS interview_slots (
  slot_id INT PRIMARY KEY AUTO_INCREMENT,
  application_id INT NOT NULL,
  round VARCHAR(60) NOT NULL,
  scheduled_at VARCHAR(40) NOT NULL,
  venue VARCHAR(160) NOT NULL,
  result VARCHAR(30) NOT NULL DEFAULT 'Pending',
  FOREIGN KEY (application_id) REFERENCES applications(application_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS offers (
  offer_id INT PRIMARY KEY AUTO_INCREMENT,
  application_id INT NOT NULL UNIQUE,
  package_lpa DOUBLE NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'Pending',
  FOREIGN KEY (application_id) REFERENCES applications(application_id)
) ENGINE=InnoDB;

-- one row per logged-in browser TAB (token is kept in that tab's sessionStorage)
CREATE TABLE IF NOT EXISTS auth_sessions (
  token_hash CHAR(64) PRIMARY KEY,
  role VARCHAR(20) NOT NULL,
  user_id INT NOT NULL,
  name VARCHAR(120) NOT NULL,
  expires_at DATETIME NOT NULL,
  INDEX idx_expires (expires_at)
) ENGINE=InnoDB;
