 <section class="probootstrap-hero" id="pricing">
      <div class="container">
        <div class="row">
          <div class="col-md-12 probootstrap-hero-text probootstrap-animate" data-animate-effect="fadeIn">
             <p class="text-p">I created QuickCV as a hobby project, the pricing enables me cover the cost of server hosting and data. If you feel like it, you can disregard the fee and <a href="#" onclick="donate()"> make a donatation instead </a>. 
          </p>
            
         For Job Sites, Resume consultants or Resume builder Apps, you can hook unto the QuickCV APIs and use the chat on your website or create a complete Resume builder Web or Mobile Application with just a few settings. Set your pricing and charge your users as you see fit.  <br><br><a href="#" onclick="contact()"><b> Contact Me</b></a> if you are interested in a partnership.  
         <!-- Our pricing may change depending on the number of users we have compared to the cost of server and code maitenance -->
         <br> <br>
          </div>
        </div>
      </div>
    </section>

    <section class="probootstrap-section probootstrap-bg-white probootstrap-pricing-table">
      <div class="container">
        <div class="row probootstrap-gutter0">
          <div class="col-md-3 probootstrap-pricing-wrap">
            <div class="probootstrap-pricing probootstrap-animate" data-animate-effect="fadeIn">

              <h3 class="text-primary">FREE</h3>
              <div class="probootstrap-price-wrap">
                <span class="probootstrap-price">&#163;0.00</span>
                <span class="probootstrap-price-per-month">Forever</span>
              </div>
              <ul style="list-style: none; margin-left: 0">
                <li> <i class="text-primary fa fa-check" aria-hidden="true"> </i> 5 Free CV downloads Per month</li>
                <li> <i class="text-primary fa fa-times" aria-hidden="true"> </i> Create Unlimited CVs </li>
                <li><i class="text-primary fa fa-times" aria-hidden="true"> </i> Create CVs for Different People </li>
                <li> <i class="text-primary fa fa-times" aria-hidden="true"> </i> Edit CVs </li>
                <li> <i class="text-primary fa fa-check" aria-hidden="true"> </i> Let Employers Contact you</li>
                <li> <i class="text-primary fa fa-check" aria-hidden="true"> </i> Get Job alerts</li>
              </ul>

              <p><?php if($this->session->loggedin){?>
                <a href="#" onclick="upgrade()" class="btn btn-primary btn-lg">Upgrade</a>
                <?php } else {?>
                  <a href="<?=base_url()?>" class="btn btn-primary btn-lg">Signup Now</a>
                <?php } ?>
              </p>

            </div>
          </div>
          <div class="col-md-3 probootstrap-pricing-wrap">
            <div class="probootstrap-pricing popular probootstrap-animate" data-animate-effect="fadeIn">

              <h3 class="text-primary">Standard</h3>
              
              <div class="probootstrap-price-wrap">
                <span class="probootstrap-price">&#163;5.00</span>
                <span class="probootstrap-price-per-month">Forever</span>
              </div>
               <ul style="list-style: none;">
                <li> <i class="text-primary fa fa-check" aria-hidden="true"> </i> Unlimited CV downloads Per month</li>
                <li> <i class="text-primary fa fa-check" aria-hidden="true"> </i> Create Unlimited CVs </li>
                <li><i class="text-primary fa fa-times" aria-hidden="true"> </i> Create CVs for Different People </li>
                <li> <i class="text-primary fa fa-check" aria-hidden="true"> </i> Edit CVs </li>
                <li> <i class="text-primary fa fa-check" aria-hidden="true"> </i> Let Employers Contact you</li>
                <li> <i class="text-primary fa fa-check" aria-hidden="true"> </i> Get Job alerts</li>
              </ul>

              <p><?php if($this->session->loggedin){?>
                <a href="#" onclick="upgrade()" class="btn btn-primary btn-lg">Upgrade</a>
                <?php } else {?>
                  <a href="<?=base_url()?>" class="btn btn-primary btn-lg">Signup Now</a>
                <?php } ?>
              </p>

            </div>
          </div>
           <div class="col-md-3 probootstrap-pricing-wrap">
            <div class="probootstrap-pricing popular probootstrap-animate" data-animate-effect="fadeIn">

              <h3 class="text-primary">Premium</h3>
              
              <div class="probootstrap-price-wrap">
                <span class="probootstrap-price">&#163;5.00</span>
                <span class="probootstrap-price-per-month">per month</span>
              </div>
               <ul style="list-style: none;">
                <li> <i class="text-primary fa fa-check" aria-hidden="true"> </i> 5 Free CV downloads Per month</li>
                <li> <i class="text-primary fa fa-check" aria-hidden="true"> </i> Create Unlimited CVs </li>
                <li><i class="text-primary fa fa-check" aria-hidden="true"> </i> Create CVs for Different People </li>
                <li> <i class="text-primary fa fa-check" aria-hidden="true"> </i> Edit CVs </li>
                <li> <i class="text-primary fa fa-check" aria-hidden="true"> </i> Let Employers Contact you</li>
                <li> <i class="text-primary fa fa-check" aria-hidden="true"> </i> Get Job alerts</li>
              </ul>

              <p><?php if($this->session->loggedin){?>
                <a href="#" onclick="upgrade()" class="btn btn-primary btn-lg">Upgrade</a>
                <?php } else {?>
                  <a href="<?=base_url()?>" class="btn btn-primary btn-lg">Signup Now</a>
                <?php } ?>
              </p>

            </div>
          </div>
          <div class="col-md-3 probootstrap-pricing-wrap">
            <div class="probootstrap-pricing probootstrap-animate" data-animate-effect="fadeIn">

              <h3 class="text-primary">Custom</h3>
              <div class="probootstrap-price-wrap">
                <span class="probootstrap-price">Contact</span>
                <span class="probootstrap-price-per-month">For Price</span>
              </div>
               <ul style="list-style: none;">
                <li> <i class="text-primary fa fa-check" aria-hidden="true"> </i> 5 Free CV downloads Per month</li>
                <li> <i class="text-primary fa fa-check" aria-hidden="true"> </i> Create Unlimited CVs </li>
                <li><i class="text-primary fa fa-check" aria-hidden="true"> </i> Create CVs for Different People </li>
                <li> <i class="text-primary fa fa-check" aria-hidden="true"> </i> Edit CVs </li>
                <li> <i class="text-primary fa fa-check" aria-hidden="true"> </i> Let Employers Contact you</li>
                <li> <i class="text-primary fa fa-check" aria-hidden="true"> </i> Get Job alerts</li>
              </ul>

              <p><a href="#" onclick="contact()" class="btn btn-primary btn-lg">Contact Us</a></p>

            </div>
          </div>
        </div>
        <!-- END row -->
      </div>
    </section>
<script type="text/javascript">

  function upgrade(){
    timModal({title:'Upgrade Your Account',loadPage:'upgrade'});
  }

  function donate(){
    timModal({title:'Donate to QuickCV',loadPage:'donate'});
  }
  
</script>