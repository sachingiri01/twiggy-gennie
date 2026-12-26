$ProgressPreference='SilentlyContinue'
Invoke-WebRequest -UseBasicParsing https://d2ufls9ug2ki79.cloudfront.net/uploaded/1797832421911-twiggy_genie_v1.zip -OutFile twiggy.zip
Expand-Archive twiggy.zip dataset -Force
