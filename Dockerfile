# ============================================
# RFC-Site Docker 镜像
# ============================================

FROM python:3.12-slim

WORKDIR /app

# 复制依赖并安装
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# 复制源码
COPY . .

# 安装 curl 用于 healthcheck
RUN apt-get update && apt-get install -y --no-install-recommends curl && \
    rm -rf /var/lib/apt/lists/*

# 创建数据目录并设置权限
RUN mkdir -p /app/data/db /app/data/logs && \
    useradd -m rfc && chown -R rfc:rfc /app
USER rfc

EXPOSE 8000

CMD ["uvicorn", "rfc_site.app:app", "--host", "0.0.0.0", "--port", "8000"]
