<section class="probootstrap-hero">
      <div class="container">
        <div class="row">
          <div class="col-md-8 col-md-offset-2 col-sm-8 col-sm-offset-2 text-center probootstrap-hero-text pb0 probootstrap-animate" data-animate-effect="fadeIn">
            <h1>Easy and Affordable Football Data API!</h1>
            <p>Whatever your budget or usecase, Easy Football API (EFA) should be affordable, easy and a breeze to implement.</p>
            <p>
              <a href="#" class="btn btn-primary btn-lg" data-toggle="modal" data-target="#signupModal">Signup Now</a>
              <a href="#" class="btn btn-primary btn-ghost" data-toggle="modal" data-target="#signupModal">Try it for free</a>
            </p>
          </div>
        </div>
      </div>
    </section>

    <section class="probootstrap-section probootstrap-bg-white probootstrap-zindex-above-showcase">
      <div class="container">
        <div class="row">
          <div class="col-md-9 col-md-offset-2 text-center section-heading probootstrap-animate" data-animate-effect="fadeIn">
            <h2>The EFA Difference</h2>
            <p class="lead">Why another Football API? Well I love the game, and what else? It is difficult to find a single Easy Football API that is easy to use and implement, affordable and comprehensive in one package. So we created EFA to solve this problem; checkout the features below</p>
          </div>
        </div>
        <!-- END row -->
        <div class="row probootstrap-gutter60">
          <div class="col-md-4 probootstrap-animate" data-animate-effect="fadeInLeft">
            <div class="service text-center">
              <div class="icon"><i class="icon-html-five"></i></div>
              <div class="text">
                <h3>Multiple Formats</h3>
                <p>EFA comes ready with Seven (7) Data formats: JSON, XML, CSV, SERIALIZED, ARRAY, HTML and PHP. All you need do is specify the format with your API call</p>
              </div>  
            </div>
          </div>
          <div class="col-md-4 probootstrap-animate" data-animate-effect="fadeIn">
            <div class="service text-center">
              <div class="icon"><i class="icon-happy"></i></div>
              <div class="text">
                <h3>Easy to Implement</h3>
                <p>EFA presents a simple and easy way to integrate the API in your application within a really short time - ether you are an expert or a novice.</p>
              </div>
            </div>
          </div>
          <div class="col-md-4 probootstrap-animate" data-animate-effect="fadeInRight">
            <div class="service text-center">
              <div class="icon"><i class="icon-globe"></i></div>
              <div class="text">
                <h3>World Wide Coverage</h3>
                <p>EFA has about 500 competitions from all over the world. From club compeitions in Afghanistan to European Champions League and international friendlies.</p>
              </div>
            </div>
          </div>

          <div class="col-md-4 probootstrap-animate" data-animate-effect="fadeInLeft">
            <div class="service text-center">
              <div class="icon"><i class="icon-coin-dollar"></i></div>
              <div class="text">
                <h3>Free/Affordable Pricing</h3>
                <p>Test our full pricing for 30 Days and pay just $50 monthly or use our Free Plan for as long as you want.</p>
              </div>  
            </div>
          </div>
          <div class="col-md-4 probootstrap-animate">
            <div class="service text-center">
              <div class="icon"><i class="icon-wordpress"></i></div>
              <div class="text">
                <h3>Widgets and Plugins</h3>
                <p>Don't want to touch any code? Our Wordpress plugins and HTML widgets allow you to use our API on your website or application without writing any code.</p>
              </div>
            </div>
          </div>
          <div class="col-md-4 probootstrap-animate" data-animate-effect="fadeInRight">
            <div class="service text-center">
              <div class="icon"><i class="icon-embed2"></i></div>
              <div class="text">
                <h3>Custom Integration</h3>
                <p>Need help with using our API or want a custom endpoint? We will be glad to help. <a href="/contact-us">Send us</a> a message and we will reply ASAP. </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="probootstrap-hero" id="pricing">
      <div class="container">
        <div class="row">
          <div class="col-md-8 col-md-offset-2 col-sm-8 col-sm-offset-2 text-center probootstrap-hero-text probootstrap-animate" data-animate-effect="fadeIn">
            <h1>Pricing </h1>
             <p class="lead">One of the reasons we created EFA is because of the cost of accessing a complete and wholesome Easy Football API. 
          </p>
            
         For Starters we offer a <b>FREE</b> package that allows you access major leagues and competitions as well as relevant data while the <b>STANDARD</b> at &#163;50/month and <b>PREMIUM</b> at &#163;100/Month gives you unlimited access to all our resources.  see <a href="coverage"> coverage table </a> for the different resources available for each package.  
         <!-- Our pricing may change depending on the number of users we have compared to the cost of server and code maitenance -->
          </div>
        </div>
      </div>
    </section>

    <section class="probootstrap-section probootstrap-bg-white probootstrap-pricing-table">
      <div class="container">
        <div class="row probootstrap-gutter0">
          <div class="col-md-3 probootstrap-pricing-wrap">
            <div class="probootstrap-pricing probootstrap-animate" data-animate-effect="fadeIn">

              <h3>FREE</h3>
              <div class="probootstrap-price-wrap">
                <span class="probootstrap-price">&#163;0.00</span>
                <span class="probootstrap-price-per-month">per month</span>
              </div>
              <ul>
                <li>20 competitions</li>
                <li> Fixtures </li>
                <li> Results </li>
                <li> Livescores </li>
                <li> 20 calls per minute</li>
              </ul>

              <p><?php if($this->session->loggedin){?>
                <a href="<?=base_url()?>upgrade" class="btn btn-primary btn-lg">Upgrade</a>
                <?php } else {?>
                  <a href="#" data-toggle="modal" data-target="#signupModal" class="btn btn-primary btn-lg">Signup Now</a>
                <?php } ?>
              </p>

            </div>
          </div>
          <div class="col-md-3 probootstrap-pricing-wrap">
            <div class="probootstrap-pricing popular probootstrap-animate" data-animate-effect="fadeIn">

              <h3>Standard</h3>
              
              <div class="probootstrap-price-wrap">
                <span class="probootstrap-price">&#163;49.99</span>
                <span class="probootstrap-price-per-month">per month</span>
              </div>
              <ul>
                <li>120 competitions</li>
                <li> Fixtures </li>
                <li> Results </li>
                <li> Livescores </li>
                <li> 30 calls per minute</li>
              </ul>

               <p><?php if($this->session->loggedin){?>
                <a href="<?=base_url()?>upgrade" class="btn btn-primary btn-lg">Subscribe</a>
                <?php } else {?>
                  <a href="#" data-toggle="modal" data-target="#signupModal" class="btn btn-primary btn-lg">Signup Now</a>
                <?php } ?>
              </p>

            </div>
          </div>
           <div class="col-md-3 probootstrap-pricing-wrap">
            <div class="probootstrap-pricing popular probootstrap-animate" data-animate-effect="fadeIn">

              <h3>Premium <span>Recommended</span></h3>
              
              <div class="probootstrap-price-wrap">
                <span class="probootstrap-price">&#163;99.99</span>
                <span class="probootstrap-price-per-month">per month</span>
              </div>
              <ul>
                <li>All competitions</li>
                <li> Fixtures </li>
                <li> Results </li>
                <li> Livescores </li>
                <li>60 calls per minute</li>
              </ul>

              <p><?php if($this->session->loggedin){?>
                <a href="<?=base_url()?>upgrade" class="btn btn-primary btn-lg">Subscribe</a>
                <?php } else {?>
                  <a href="#" data-toggle="modal" data-target="#signupModal" class="btn btn-primary btn-lg">Signup Now</a>
                <?php } ?>
              </p>

            </div>
          </div>
          <div class="col-md-3 probootstrap-pricing-wrap">
            <div class="probootstrap-pricing probootstrap-animate" data-animate-effect="fadeIn">

              <h3>Custom</h3>
              <div class="probootstrap-price-wrap">
                <span class="probootstrap-price">Contact</span>
                <span class="probootstrap-price-per-month">For Price</span>
              </div>
              <ul>
                <li>More Competitions?</li>
                <li>Custom API Endpoints?</li>
                <li>More Calls?</li>
              </ul>

              <p><a href="contact" class="btn btn-primary btn-lg">Contact Us</a></p>

            </div>
          </div>
        </div>
        <!-- END row -->
      </div>
    </section>