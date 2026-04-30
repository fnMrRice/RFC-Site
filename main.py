"""
应用启动入口
"""

import uvicorn
from rfc_site.app import app
from rfc_site import config

if __name__ == "__main__":
    uvicorn.run(
        "rfc_site.app:app",
        host=config.HOST,
        port=config.PORT,
        reload=config.RELOAD,
    )
