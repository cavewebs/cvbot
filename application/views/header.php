<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title> <?php echo $title; ?> </title>
    <meta name="description" content="Free and easy to use football/soccer data API">
    <meta name="keywords" content="Easy Football Data API, Easy Football API, EFA, EFA football API, EFA API, Free Football API, Best football data API, free football match fixtures API, free Live scores football API,  free soccer API, Football Data API">
    
    <link rel="stylesheet" href="https://fonts.googleapis.com/css?family=Poppins:400,500,700">
    <link rel="stylesheet" href="<?php echo base_url()?>assets/css/styles-merged.css">
    <link rel="stylesheet" href="<?=base_url()?>assets/css/style.min.css">
    <link rel="icon" href="<?php echo base_url()?>assets/img/efa_logo.png">

    <!--[if lt IE 9]>
      <script src="<?=base_url()?>assets/js/vendor/html5shiv.min.js"></script>
      <script src="<?=base_url()?>assets/js/vendor/respond.min.js"></script>
    <![endif]-->
  </head>
  <body>
    
    <!-- Fixed navbar -->
    <!-- navbar-fixed-top  -->
    
    
    <nav class="navbar probootstrap-megamenu navbar-default probootstrap-navbar sticky">
      <div class="container">
        <div class="navbar-header">
          <button type="button" class="navbar-toggle collapsed" data-toggle="collapse" data-target="#navbar-collapse" aria-expanded="false" aria-controls="navbar">
            <span class="sr-only">Toggle navigation</span>
            <span class="icon-bar"></span>
            <span class="icon-bar"></span>
            <span class="icon-bar"></span>
          </button>
          <a class="navbar-brand" href="<?=base_url()?>" title="Football Data API">Easy Football API</a>
        </div>

        <div id="navbar-collapse" class="navbar-collapse collapse">
          <ul class="nav navbar-nav navbar-right">
            <li><a href="<?=base_url()?>#pricing">Pricing</a></li>
            <li><a href="<?=base_url()?>coverage">Coverage</a></li>
            <li><a href="<?=base_url()?>documentation">Documentation</a></li>
            <!-- <li class="dropdown">
              <a href="#" data-toggle="dropdown" class="dropdown-toggle">Services</a>
              <ul class="dropdown-menu">
                <li><a href="about.html">Data Feeds</a></li>
                <li><a href="team.html">API</a></li>
                <li><a href="team.html">Wordpress Plugin</a></li>
                <li class="dropdown-submenu dropdown">
                  <a href="#" data-toggle="dropdown" class="dropdown-toggle"><span>Widgets</span></a>
                  <ul class="dropdown-menu">
                    <li><a href="#">Livescores Widget</a></li>
                    <li><a href="#">Fixtures Widget</a></li>
                    <li><a href="#">Results Widgets</a></li>
                    <li><a href="#">Tables/Standings Widgets</a></li>
                  </ul>
                </li>
              </ul>
            </li> -->
            <li><a href="contact">Contact</a></li>
            <?php if($this->session->loggedin){?>
              <li  class="probootstra-cta-button"><a href="dashboard" class="btn btn-ghost">My Profile</a></li>
            <li><a href="logout">Logout</a></li>
            <?php } else {?>
            <li class="probootstra-cta-button"><a href="#" class="btn" data-toggle="modal" data-target="#loginModal">Log in</a></li>
            <li class="probootstra-cta-button last"><a href="#" class="btn btn-ghost" data-toggle="modal" data-target="#signupModal">Sign up</a></li>
          <?php }?>
          </ul>
        </div>
      </div>
    </nav>
