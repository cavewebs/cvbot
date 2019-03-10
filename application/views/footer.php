    <section class="probootstrap-cta">
      <div class="container">
        <div class="row">
          <div class="col-md-12">
            <h2 class="probootstrap-animate" data-animate-effect="fadeInRight">Is there anything you would like to say? I'd love to hear it.</h2>
            <a href="#" role="button" class="btn btn-primary btn-lg btn-ghost probootstrap-animate" data-animate-effect="fadeInLeft">Send a Message</a>
          </div>
        </div>
      </div>
    </section>

    <footer class="probootstrap-footer">
      <div class="container">
        <div class="row">
          <div class="col-md-12 copyright probootstrap-animate text-center">
            <p><small>&copy; 2018 - <?php echo date('Y');?> <a href="#">Football Data API</a>. All Rights Reserved. <br> Template inspired <i class="icon icon-heart"></i> by <a href="https://uicookies.com/">uicookies.com</a></small></p>
          </div>
        </div>
      </div>
    </footer>
    

    <!-- Modal login -->
    <div class="modal fadeInUp probootstrap-animated" id="loginModal" tabindex="-1" role="dialog" aria-labelledby="loginModalLabel" aria-hidden="true">
      <div class="vertical-alignment-helper">
        <div class="modal-dialog modal-md vertical-align-center">
          <div class="modal-content">
            <button type="button" class="close" data-dismiss="modal" aria-hidden="true"><i class="icon-cross"></i></button>
            <div class="probootstrap-modal-flex">
               <div class="probootstrap-modal-figure" style="background-image: url(<?=base_url()?>assets/img/efasquare.jpg);"></div>
                  <div class="probootstrap-modal-content">
                    <div id="SIF">
                      <h3>Signin to Your Account</h3>
                      <span id="errorzz"></span>
                      <form action="#" class="probootstrap-form" id="signInForm">
                        <div class="form-group">
                          <input type="text" class="form-control" id="siEmail" name="siEmail" placeholder="Email">
                        </div> 
                        <div class="form-group">
                          <input type="password" name="siPswd" class="form-control" id="siPswd" placeholder="Password">
                        </div> 
                        <div class="form-group clearfix mb40">
                          <a href="#" onclick="forgotit()" id="#forgotit" class="probootstrap-forgot">Forgot Password?</a>
                        </div>
                        <div class="form-group text-left">
                          <div class="row">
                            <div class="col-md-6">
                              <input type="submit" class="btn btn-primary btn-block" value="Sign In">
                            </div>
                          </div>
                        </div> 
                      </form>
                    </div>
                    <div id="FPF">
                      <h3>Recover your password</h3>                      
                      <span id="errorzf"></span>
                      <form action="#" class="probootstrap-form" id="forgotPswd">
                          <p> Enter your registered email address below </p>
                          <div class="form-group">
                            <input type="text" class="form-control" id="rEmail" name="rEmail" placeholder="Email">
                          </div> 
                          <div class="form-group clearfix mb40">
                            <a href="#" onclick="backtoLogin()" id="#backtoLogin" class="probootstrap-forgot">Back to Login</a>
                          </div>
                          <div class="form-group text-left">
                            <div class="row">
                              <div class="col-md-6">
                                <input type="submit" class="btn btn-primary btn-block" value="Submit">
                              </div>
                            </div>
                          </div>                   
                      </form>
                    </div>
              </div>
            </div>
          </div>
        </div>
      </div> 
    </div>
    <!-- END modal login -->
    
    <!-- Modal signup -->
    <div class="modal fadeInUp probootstrap-animated" id="signupModal" tabindex="-1" role="dialog" aria-labelledby="signupModalLabel" aria-hidden="true">
      <div class="vertical-alignment-helper">
        <div class="modal-dialog modal-md vertical-align-center">
          <div class="modal-content">

            <button type="button" class="close" data-dismiss="modal" aria-hidden="true"><i class="icon-cross"></i></button>
            <div class="probootstrap-modal-flex">
               <div class="probootstrap-modal-figure" style="background-image: url(<?=base_url()?>assets/img/efasquare.jpg); background-position: right ;"></div>
             <div class="probootstrap-modal-content">
                <h2> Signup for EFA Account</h2>
                <span id="errorz"></span>                  
                <form action="#" class="probootstrap-form" id="signupForm">
                  <div class="form-group">
                    <input type="text" class="form-control" id="suName" name="suName" placeholder="Name">
                  </div> 
                  <div class="form-group">
                    <input type="text" class="form-control" id="suEmail" name="suEmail" placeholder="Email">
                  </div> 
                  <div class="form-group">
                    <input type="password" class="form-control" name="suPswd" id="suPswd" placeholder="Type Password">
                  </div> 
                  <div class="form-group clearfix mb40">
                  </div>
                  <div class="form-group text-left">
                    <div class="row">
                      <div class="col-md-6">
                        <input type="submit" class="btn btn-primary btn-block" value="Sign Up">
                      </div>
                    </div>
                    
                  </div>
                  <div class="form-group probootstrap-or">
                    <span><em>or</em></span>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
    <!-- END modal signup --> 
    <script src="<?=base_url()?>assets/js/scripts.min.js"></script>
    <script src="https://cdn.datatables.net/1.10.19/js/jquery.dataTables.min.js"></script>
    <script src="https://cdn.datatables.net/1.10.19/js/dataTables.bootstrap4.min.js"></script> 
    <script src="<?=base_url()?>assets/js/custom.min.js"></script>
    <script src="<?=base_url()?>assets/js/form_scripts.js"></script>
    <script>
        $(document).ready( function () {
        $('#example').DataTable();
        } );
     
    </script>
  </body>
</html>