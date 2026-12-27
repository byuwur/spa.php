<?php
/*
 * File: home.php
 * Desc: Entry point for the Single Page Application (SPA). This file initializes configurations, handles routing, and loads the main structure of the SPA, including the header, content container, and footer. The page also includes necessary CSS and JS resources.
 * Deps: ./_init.php, _common.php, _functions.php, _plugins.php, ./_routes.php, _router.php
 * Copyright (c) 2026 Andrés Trujillo [Mateus] @byUwUr
 */

// Sets a flag to enable the inclusion of local storage variables in the HTML output
$setLocalStorage = true;
// Initialize this application's environment, paths, storage, and runtime state
require_once "./_init.php";
// Include utility functions
require_once "{$TO_HOME}/../_functions.php";
// Include common functions and initializations
require_once "{$TO_HOME}/../_common.php";
// Include composer libraries
require_once "{$TO_HOME}/../_plugins.php";
// Include database connections
//require_once "{$TO_HOME}/../_config.php";
// Load the routes configuration
require_once "{$TO_HOME}/_routes.php";
// Route the request based on the URI
require_once "{$TO_HOME}/../_router.php";
// Include auth management
//require_once "{$TO_HOME}/_auth.php";

// ===== DEMO CONFIGURATION =====
require_once "{$TO_HOME}/common.example.php";
// === PHP ===
//enable_progressive_rendering();
?>

<head>
  <meta charset="UTF-8" />
  <meta name="referrer" content="origin" />
  <?= render_route_metadata($routeMetadata, [
    "title" => $LANG["title.default"],
    "description" => $LANG["meta.description"],
    "canonical" => $LANG["meta.url"],
    "image" => "https://byuwur.github.io/img/logo.png",
    "og:type" => "website",
    "og:image:alt" => "SPA.php | byUwUr",
    "og:site_name" => "SPA.php | byUwUr",
    "og:locale" => $LANG["meta.locale"],
    "twitter:card" => "summary",
    "twitter:creator" => "@byUwUr",
    "twitter:image:alt" => "SPA.php | byUwUr",
    "robots" => "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1",
  ]) ?>
  <meta name="viewport" content="width=device-width,initial-scale=1,shrink-to-fit=no" />
  <meta name="author" content="Andrés Trujillo [Mateus] @byUwUr" />
  <meta name="keywords" content="<?= escape_html($LANG["meta.keywords"]) ?>" />
  <meta name="copyright" content="@byUwUr" />
  <meta name="theme-color" content="#300" />
  <!-- <link rel="alternate" hreflang="es" href="https://byuwur.co/spa.php/demo/es" /> -->
  <link rel="alternate" hreflang="es" href="https://spa.byuwur.co/demo/es" />
  <!-- <link rel="alternate" hreflang="en" href="https://byuwur.co/spa.php/demo/en" /> -->
  <link rel="alternate" hreflang="en" href="https://spa.byuwur.co/demo/en" />
  <!-- <link rel="alternate" hreflang="ja" href="https://byuwur.co/spa.php/demo/ja" /> -->
  <link rel="alternate" hreflang="ja" href="https://spa.byuwur.co/demo/ja" />
  <!-- <link rel="alternate" hreflang="x-default" href="https://byuwur.co/spa.php/demo/" /> -->
  <link rel="alternate" hreflang="x-default" href="https://spa.byuwur.co/demo/" />
  <link rel="icon" type="image/png" href="<?= "{$HOME_PATH}/../img/byuwur.png" ?>" />
  <link rel="apple-touch-icon" href="<?= "{$HOME_PATH}/../img/byuwur.png" ?>" />
  <!-- Remove per your needs -->
  <link rel="stylesheet" href="<?= "{$HOME_PATH}/../css/animate.min.css" ?>" />
  <link rel="stylesheet" href="<?= "{$HOME_PATH}/../css/fontawesome.min.css" ?>" />
  <link rel="stylesheet" href="<?= "{$HOME_PATH}/../css/jquery-ui.min.css" ?>" />
  <link rel="stylesheet" href="<?= "{$HOME_PATH}/../css/shards.css" ?>" />
  <link rel="stylesheet" href="<?= "{$HOME_PATH}/../css/bootstrap.min.css" ?>" />
  <link rel="stylesheet" href="<?= "{$HOME_PATH}/../css/swiper.min.css" ?>" />
  <link rel="stylesheet" href="<?= "{$HOME_PATH}/../css/video.min.css" ?>" />
  <link rel="stylesheet" href="<?= "{$HOME_PATH}/../css/select2.min.css" ?>" />
  <link rel="stylesheet" href="<?= "{$HOME_PATH}/../css/pickr.min.css" ?>" />
  <link rel="stylesheet" href="<?= "{$HOME_PATH}/../css/dropzone.min.css" ?>" />
  <link rel="stylesheet" href="<?= "{$HOME_PATH}/../_common.css" ?>" />
  <script src="<?= "{$HOME_PATH}/../js/jquery.min.js" ?>" defer></script>
  <script src="<?= "{$HOME_PATH}/../js/jquery-ui.min.js" ?>" defer></script>
  <script src="<?= "{$HOME_PATH}/../js/popper.min.js" ?>" defer></script>
  <script src="<?= "{$HOME_PATH}/../js/shards.min.js" ?>" defer></script>
  <script src="<?= "{$HOME_PATH}/../js/bootstrap.min.js" ?>" defer></script>
  <script src="<?= "{$HOME_PATH}/../js/swiper.min.js" ?>" defer></script>
  <script src="<?= "{$HOME_PATH}/../js/video.min.js" ?>" defer></script>
  <script src="<?= "{$HOME_PATH}/../js/select2.full.min.js" ?>" defer></script>
  <script src="<?= "{$HOME_PATH}/../js/pickr.min.js" ?>" defer></script>
  <script src="<?= "{$HOME_PATH}/../js/dropzone.min.js" ?>" defer></script>
  <script src="<?= "{$HOME_PATH}/../js/typed.min.js" ?>" defer></script>
  <script src="<?= "{$HOME_PATH}/../js/particles-ui.min.js" ?>" defer></script>
  <script src="<?= "{$HOME_PATH}/../_functions.js" ?>" defer></script>
  <script src="<?= "{$HOME_PATH}/../_common.js" ?>" defer></script>
  <script src="<?= "{$HOME_PATH}/../_spa.js" ?>" defer></script>
  <!-- Add your overrides below -->
</head>

<body data-theme-surface="DEMO_THEME" data-bs-theme="<?= escape_html($APP_THEME) ?>">
  <!-- byuwur/spa.php | Copyright (c) 2026 Andrés Trujillo [Mateus] @byUwUr -->
  <noscript>
    <section id="noscript-intro" aria-labelledby="noscript-title">
      <h1 id="noscript-title"><?= escape_html($LANG["title.default"]) ?></h1>
      <p><?= escape_html($LANG["meta.description"]) ?></p>
      <p><?= escape_html($LANG["demo.description"]) ?></p>
      <p><a href="https://github.com/byuwur/spa.php">GitHub</a></p>
    </section>
  </noscript>
  <section id="intro" class="d-none">
    <!-- Add a short description to help SEO -->
    <?= escape_html($LANG["meta.description"]) ?>
  </section>
  <div id="spa-loader" data-spa-in="none" data-spa-out="fadeOut">
    <div class="load-circle-back"></div>
    <div class="load-circle-fore"></div>
    <div class="load-text"><?= $LANG["loader.loading"] ?></div>
  </div>
  <div id="bywr-accessibility"></div>
  <video class="video-container" muted loop autoplay playsinline>
    <source src="<?= "{$HOME_PATH}/img/bg.mp4" ?>" type="video/mp4" />
  </video>
  <div id="particles"></div>
  <nav id="spa-nav" data-spa-persist="above-loader"></nav>
  <main id="spa-content"></main>
  <footer id="spa-foot"></footer>
  <script>
    document.addEventListener("bySPA:load", (event) => {
      const lang = event.detail.get?.lang;
      if (["es", "en", "ja"].includes(lang)) document.documentElement.lang = lang;
    });
  </script>
</body>

</html>
<?php
while (ob_get_level() > 0)
  ob_end_flush();
?>