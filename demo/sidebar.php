<?php
require_once "./_init.php";
require_once "{$TO_HOME}/../_functions.php";
require_once "{$TO_HOME}/../_common.php";
//require_once "{$TO_HOME}/../_plugins.php";
//require_once "{$TO_HOME}/../_config.php";
require_once "{$TO_HOME}/_routes.php";
//require_once "{$TO_HOME}/../_router.php";
//require_once "{$TO_HOME}/../_auth.php";
// ===== DEMO CONFIGURATION =====
require_once "{$TO_HOME}/common.example.php";
// === PHP ===
//enable_progressive_rendering();
$creditYear = date("Y");
$creditUrl = escape_html($MATEUS_LINK);
$BYUWUR_LINK = /* HTML */ <<<HTML
&copy; {$creditYear} <a href="{$creditUrl}" target="_blank" rel="noopener noreferrer">@byUwUr</a> ·
<span class="d-inline-block">
  <span data-sidebar="made_with"></span><i class="fas fa-heart" role="img" aria-label="love" data-sidebar-label="love"></i><span data-sidebar="by"></span> <a href="{$creditUrl}" target="_blank" rel="noopener noreferrer">BONYUR</a>
</span><br>
<!--span data-sidebar="rights"></span-->
HTML;
$sidebar_logo = escape_html(json_encode("{$HOME_PATH}/../img/byuwur.png", JSON_UNESCAPED_SLASHES));
?>
<nav id="bywr-sidebar" class="bywr-sidebar accordion bywr-accordion bg-dark-transparent bg-blurred text-white">
  <div class="overlay"></div>
  <div class="bywr-sidebar-header gap-2">
    <div class="navbar-brand has-background-contain" role="img" aria-label="BONYUR" data-sidebar-logo="SPA.php" style="height: 2.38rem; width: 2.38rem; background-image: url(<?= $sidebar_logo ?>)"></div>
    <strong class="wordmark">SPA<span>.php</span></strong>
  </div>
  <div id="sidebar-pages" class="bywr-sidebar-content accordion-item bywr-sidebar-options">
    <a class="bywr-sidebar-option" href="<?= "/{$ROUTE_HOME}" ?>">
      <i class="fas fa-home"></i> <span><?= escape_html($LANG["nav.home"]) ?></span><i class="fas fa-angle-right ms-auto"></i>
    </a>
    <a class="bywr-sidebar-option" href="<?= "/{$ROUTE_KIT}" ?>">
      <i class="fas fa-layer-group"></i><span><?= escape_html("UI Kit") ?></span><i class="fas fa-angle-right ms-auto"></i>
    </a>
    <a class="bywr-sidebar-option" href="<?= "/{$ROUTE_DOTVIEW}" ?>">
      <i class="fas fa-laptop-code"></i> <span>dotview</span><i class="fas fa-angle-right ms-auto"></i>
    </a>
    <!--a class="bywr-sidebar-option" href="<?= "/{$ROUTE_PAGE}" ?>">
      <i class="fas fa-dice-one"></i> <span><?= escape_html($LANG["nav.page"]) ?></span><i class="fas fa-angle-right ms-auto"></i>
    </a-->
    <a class="bywr-sidebar-option" href="<?= "/{$ROUTE_VIDEO}" ?>">
      <i class="fas fa-video"></i> <span><?= escape_html($LANG["nav.video"]) ?></span><i class="fas fa-angle-right ms-auto"></i>
    </a>
    <a class="bywr-sidebar-option" href="<?= "/{$ROUTE_PDF}" ?>">
      <i class="fas fa-file"></i> <span><?= escape_html($LANG["nav.pdf"]) ?></span><i class="fas fa-angle-right ms-auto"></i>
    </a>
    <a class="bywr-sidebar-option" href="<?= "/{$ROUTE_ERROR}" ?>">
      <i class="fas fa-bug"></i> <span><?= escape_html($LANG["nav.error"]) ?></span><i class="fas fa-angle-right ms-auto"></i>
    </a>
  </div>
  <div id="sidebar-options" class="bywr-sidebar-content accordion-item flex-grow-0">
    <button class="accordion-header accordion-button p-2o5 collapsed" data-bs-toggle="collapse" data-by-submenu="flyout" data-bs-target="#lang-drop" aria-expanded="false" aria-controls="lang-drop">
      <i class="fas fa-language"></i><span data-sidebar="language"></span>
    </button>
    <div id="lang-drop" class="accordion-collapse collapse bg-dark-transparent" data-bs-parent="#bywr-sidebar">
      <div class="d-flex flex-row">
        <a class="bywr-sidebar-option" href="<?= "/{$ROUTE_ES}" ?>" data-sidebar-language="es">
          <div class="inline-logo has-background-contain" aria-hidden="true" style="background-image: url('img/co.svg')"></div>
          ES<i class="fas fa-angle-right ms-auto"></i>
        </a>
        <a class="bywr-sidebar-option" href="<?= "/{$ROUTE_EN}" ?>" data-sidebar-language="en">
          <div class="inline-logo has-background-contain" aria-hidden="true" style="background-image: url('img/gb.svg')"></div>
          EN<i class="fas fa-angle-right ms-auto"></i>
        </a>
      </div>
      <!--a class="bywr-sidebar-option" href="javascript:;"><i class="fas fa-home"></i>Home<i class="fas fa-angle-right ms-auto"></i></a-->
    </div>
    <p class="m-0 p-2 border-top" style="font-size: 0.75rem;">
      <?= $BYUWUR_LINK ?>
      <small data-sidebar-version></small>
    </p>
  </div>
  <button type="button" id="bywr-sidebar-toggle" class="bywr-sidebar-toggle" data-bs-toggle="tooltip" aria-controls="sidebar-pages sidebar-options">
    <i class="fas fa-bars" aria-hidden="true"></i><span></span>
  </button>
  <div id="bywr-sidebar-hidden" class="bywr-sidebar-hidden">
    <div class="navbar-brand has-background-contain mt-auto" role="img" data-sidebar-logo="SPA.php" style="height: 3rem; width: 3rem; background-image: url(<?= $sidebar_logo ?>)"></div>
  </div>
</nav>
<script>
  $(() => {
    $("html").attr("lang", <?= js_encode($APP_LANG) ?>);
  });
</script>
<?php
while (ob_get_level() > 0)
  ob_end_flush();
?>