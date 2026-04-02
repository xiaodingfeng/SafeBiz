FROM python:3.11-slim

# ⏰ 【关键：设置时区为北京时间】
ENV TZ=Asia/Shanghai
RUN ln -snf /usr/share/zoneinfo/$TZ /etc/localtime && echo $TZ > /etc/timezone

WORKDIR /app

# ── System dependencies ──────────────────────────────────────────────────────
# tesseract-ocr          : OCR engine used by pytesseract
# tesseract-ocr-chi-sim  : Simplified Chinese language data
# tesseract-ocr-eng      : English language data (usually included, kept explicit)
# libpq-dev / gcc        : needed to compile psycop2-binary
# poppler-utils          : needed by pdfplumber for PDF rendering
RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc \
    libpq-dev \
    tesseract-ocr \
    tesseract-ocr-chi-sim \
    tesseract-ocr-eng \
    poppler-utils \
    libgl1 \
    libzbar0 \
    && rm -rf /var/lib/apt/lists/*

# ── Python dependencies ──────────────────────────────────────────────────────
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# ── Application code ─────────────────────────────────────────────────────────
COPY . .

EXPOSE 8000

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--reload"]